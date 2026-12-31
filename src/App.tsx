import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  clampStr,
  db,
  formatFriendlyAuthError,
  formatFriendlyFirestoreError,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  buildBackupPayload,
  deleteCloudBackupSnapshot,
  deleteLocalBackupSnapshot,
  loadCloudBackups,
  loadLocalBackups,
  loadLocalSiteConfig,
  loadSiteConfigFromFirestore,
  normalizeHeroTitleOrdinal,
  persistLocalSiteConfigExact,
  saveCloudBackupSnapshot,
  saveLocalBackupSnapshot,
  saveLocalSiteConfig,
  saveSiteConfigToFirestore,
} from './lib/siteConfig';
import { startLiveUpdateWatcher } from './lib/autoSync';
import {
  deleteManualPdfChunksFromFirestore,
  loadLocalManualPdf,
  parseFirestorePdfPointer,
  uploadManualPdfChunksToFirestore,
} from './lib/manualPdfStorage';
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_ATTEMPTS,
  DEMO_COURSES,
  DEMO_DOUBTS,
  DEMO_MATERIALS,
  DEMO_QUIZZES,
  DEMO_REGISTRATIONS,
  isDemoId,
  normalizeCourseId,
} from './lib/demoData';
import {
  OperationType,
  type Announcement,
  type BackupPayload,
  type BackupSnapshotRecord,
  type Course,
  type Doubt,
  type Quiz,
  type QuizAttempt,
  type Registration,
  type SiteConfig,
  type StudyMaterial,
  type UserProfile,
  type UserRoleRecord,
  type UserRoleType,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type ActiveView } from './components/Header';
import { Footer } from './components/Footer';
import { LgpdModal } from './components/LgpdModal';
import { PublicPortal } from './components/PublicPortal';
import { StudentArea } from './components/StudentArea';
import { AdminPanel } from './components/AdminPanel';
import { AdminAccessModal } from './components/AdminAccessModal';
import { GuidePage } from './components/GuidePage';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

const DEMO_REGS_STORAGE_KEY = 'jeb2027_demo_regs_v1';

function loadStoredDemoRegistrations(uid: string): Registration[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(DEMO_REGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, Registration[]>;
    const list = parsed?.[uid];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveStoredDemoRegistrations(
  uid: string,
  regs: Registration[]
): void {
  if (!uid) return;
  try {
    const raw = localStorage.getItem(DEMO_REGS_STORAGE_KEY);
    const parsed: Record<string, Registration[]> = raw
      ? (JSON.parse(raw) as Record<string, Registration[]>)
      : {};
    parsed[uid] = regs;
    localStorage.setItem(DEMO_REGS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota errors
  }
}

function PortalShell() {
  const [activeView, setActiveView] = useState<ActiveView>('public');
  const [lgpdOpen, setLgpdOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRoleType>('aluno');
  const [authSigningIn, setAuthSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const signingInRef = useRef(false);

  // Data state
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const coursesRef = useRef<Course[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');

  // Authenticated state
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [myRegistrations, setMyRegistrations] = useState<Registration[]>([]);
  const [demoRegistrations, setDemoRegistrations] = useState<Registration[]>([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const [registrationsError, setRegistrationsError] = useState<string | null>(null);
  const migratedDemoKeysRef = useRef<Set<string>>(new Set());
  const [myDoubts, setMyDoubts] = useState<Doubt[]>([]);
  const [activeQuizzes, setActiveQuizzes] = useState<Quiz[]>([]);
  const [myAttempts, setMyAttempts] = useState<QuizAttempt[]>([]);

  // Restricted panel password gate state (kept strictly in memory — locks on refresh or SAIR)
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [instructorUnlocked, setInstructorUnlocked] = useState(false);
  const [adminGateOpen, setAdminGateOpen] = useState(false);

  // Editable ONE PAGE structure & real-time backup state
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() =>
    loadLocalSiteConfig()
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const hasUnsavedChangesRef = useRef(false);
  const lastCloudManualPdfPointerRef = useRef<string>('');
  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
    window.__JEB_HAS_UNSAVED_CHANGES__ = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  useEffect(() => {
    return startLiveUpdateWatcher();
  }, []);
  const [savingAll, setSavingAll] = useState(false);
  const [lastSavedAtIso, setLastSavedAtIso] = useState<string | null>(null);
  const [lastAutoBackupAtIso, setLastAutoBackupAtIso] = useState<string | null>(
    null
  );
  const [localBackups, setLocalBackups] = useState<BackupSnapshotRecord[]>(() =>
    loadLocalBackups()
  );
  const [cloudBackups, setCloudBackups] = useState<BackupSnapshotRecord[]>([]);

  // Staff/Admin state
  const [allRegistrations, setAllRegistrations] = useState<Registration[]>([]);
  const [allDoubts, setAllDoubts] = useState<Doubt[]>([]);
  const [allQuizzes, setAllQuizzes] = useState<Quiz[]>([]);
  const [allAttempts, setAllAttempts] = useState<QuizAttempt[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [rolesList, setRolesList] = useState<UserRoleRecord[]>([]);

  const isAdmin =
    Boolean(user?.emailVerified) &&
    (user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ||
      role === 'administrador');
  const isStaff = isAdmin || (Boolean(user?.emailVerified) && role === 'instrutor');

  // Effective datasets: real Firestore records always take priority; simulated data fills empty modules for full evaluation
  const effectiveCourses = courses.length > 0 ? courses : DEMO_COURSES;
  const effectiveAnnouncements =
    announcements.length > 0 ? announcements : DEMO_ANNOUNCEMENTS;
  const effectiveMaterials = materials.length > 0 ? materials : DEMO_MATERIALS;
  const effectiveActiveQuizzes =
    activeQuizzes.length > 0 ? activeQuizzes : DEMO_QUIZZES;
  const effectiveAdminQuizzes = allQuizzes.length > 0 ? allQuizzes : DEMO_QUIZZES;
  const effectivePublicDoubts =
    allDoubts.length > 0
      ? allDoubts
      : myDoubts.length > 0
      ? myDoubts
      : DEMO_DOUBTS;
  const effectiveStudentDoubts = myDoubts.length > 0 ? myDoubts : DEMO_DOUBTS;
  const effectiveAdminDoubts = allDoubts.length > 0 ? allDoubts : DEMO_DOUBTS;
  const effectiveAdminRegistrations =
    allRegistrations.length > 0 ? allRegistrations : DEMO_REGISTRATIONS;
  const effectiveStudentRegistrations = (() => {
    const byKey = new Map<string, Registration>();
    const upsert = (reg: Registration, isReal: boolean) => {
      const normalizedStatus = String(reg.status || '').trim().toLowerCase();
      const normCourseId = normalizeCourseId(reg.courseId);
      const key =
        normalizedStatus !== 'cancelada' && normCourseId
          ? `course:${normCourseId}`
          : `id:${reg.id}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, reg);
        return;
      }
      const existingIsReal = !isDemoId(existing.id);
      if (isReal && !existingIsReal) {
        byKey.set(key, reg);
        return;
      }
      if (!isReal && existingIsReal) return;
      const existingStatus = String(existing.status || '').trim().toLowerCase();
      if (existingStatus !== 'confirmada' && normalizedStatus === 'confirmada') {
        byKey.set(key, reg);
      }
    };

    // 1. Real Firestore registrations owned by the current UID always take priority
    for (const reg of myRegistrations) {
      upsert(reg, true);
    }

    // 2. For staff accounts, reconcile matching real registrations by UID or verified email
    if (isStaff && user?.emailVerified) {
      const userEmail = (user.email || '').trim().toLowerCase();
      for (const reg of allRegistrations) {
        const regEmail = (reg.email || '').trim().toLowerCase();
        if (reg.userId === user.uid || (userEmail && regEmail === userEmail)) {
          upsert(reg, true);
        }
      }
    }

    // 3. Include locally saved simulated enrollments for the current student
    //    (matched via normalized courseId so publishing courses never hides them)
    for (const reg of demoRegistrations) {
      if (user && reg.userId && reg.userId !== user.uid) continue;
      const normRegCourseId = normalizeCourseId(reg.courseId);
      const matchesCatalog = effectiveCourses.some(
        (c) => normalizeCourseId(c.id) === normRegCourseId
      );
      if (!matchesCatalog && !reg.courseTitle) continue;
      upsert(reg, false);
    }

    return Array.from(byKey.values());
  })();
  const effectiveAdminAttempts =
    allAttempts.length > 0 ? allAttempts : DEMO_ATTEMPTS;
  const resolvedSelectedCourseId =
    selectedCourseId && effectiveCourses.some((c) => c.id === selectedCourseId)
      ? selectedCourseId
      : effectiveCourses.find((c) => c.status === 'Aberto')?.id ||
        effectiveCourses[0]?.id ||
        '';

  const notify = useCallback(
    (message: string, tone: 'success' | 'error' = 'success') => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const duration = toast.tone === 'error' ? 9000 : 5000;
    const t = setTimeout(() => setToast(null), duration);
    return () => clearTimeout(t);
  }, [toast]);

  // ─── Scoped materials loader (matches Firestore rule: resource.data.courseId is string) ───
  const loadMaterialsForCourses = useCallback(
    async (courseIds: string[]): Promise<StudyMaterial[]> => {
      const uniqueIds = Array.from(
        new Set(courseIds.filter((id) => typeof id === 'string' && id.length > 0))
      );
      if (uniqueIds.length === 0) return [];
      const chunks: string[][] = [];
      for (let i = 0; i < uniqueIds.length; i += 30) {
        chunks.push(uniqueIds.slice(i, i + 30));
      }
      const snaps = await Promise.all(
        chunks.map((chunk) =>
          getDocs(
            query(
              collection(db, 'materials'),
              where('courseId', 'in', chunk),
              limit(100)
            )
          )
        )
      );
      const byId = new Map<string, StudyMaterial>();
      for (const snap of snaps) {
        for (const d of snap.docs) {
          byId.set(d.id, {
            id: d.id,
            ...(d.data() as Omit<StudyMaterial, 'id'>),
          });
        }
      }
      return Array.from(byId.values());
    },
    []
  );

  // ─── Public Catalog & Mural loader ───
  const loadPublicData = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const [coursesSnap, annSnap, remoteConfig] = await Promise.all([
        getDocs(query(collection(db, 'courses'), orderBy('order', 'asc'), limit(50))),
        getDocs(query(collection(db, 'announcements'), limit(50))),
        loadSiteConfigFromFirestore(),
      ]);
      const loadedCourses = coursesSnap.docs.map(
        (d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) })
      );
      coursesRef.current = loadedCourses;
      setCourses(loadedCourses);
      setSelectedCourseId((prev) =>
        prev && loadedCourses.some((c) => c.id === prev)
          ? prev
          : loadedCourses[0]?.id || ''
      );

      // If auth finished before public courses loaded, hydrate materials now
      if (auth.currentUser && loadedCourses.length > 0) {
        const currentUid = auth.currentUser.uid;
        try {
          const mats = await loadMaterialsForCourses(loadedCourses.map((c) => c.id));
          if (auth.currentUser?.uid === currentUid) {
            setMaterials(mats);
          }
        } catch (err) {
          console.error('Erro ao carregar materiais do aluno:', err);
        }
      }

      const loadedAnns = annSnap.docs.map(
        (d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) })
      );
      setAnnouncements(loadedAnns);

      if (remoteConfig) {
        if (remoteConfig.journey.manualPdfUrl) {
          lastCloudManualPdfPointerRef.current = remoteConfig.journey.manualPdfUrl;
        }
        if (!hasUnsavedChangesRef.current) {
          setSiteConfig((prev) => {
            const prevTime = prev.updatedAtIso ? Date.parse(prev.updatedAtIso) : 0;
            const remoteTime = remoteConfig.updatedAtIso
              ? Date.parse(remoteConfig.updatedAtIso)
              : 0;
            if (remoteTime > prevTime) {
              persistLocalSiteConfigExact(remoteConfig);
              return remoteConfig;
            }
            return prev;
          });
        }
      }
    } catch (err) {
      console.error('Erro ao carregar dados públicos:', err);
    } finally {
      setLoadingPublic(false);
    }
  }, [loadMaterialsForCourses]);

  // ─── Sync authenticated profile + resolve trusted role ───
  const resolveRoleAndProfile = useCallback(async (u: User): Promise<UserRoleType> => {
    if (u.emailVerified) {
      const userRef = doc(db, 'users', u.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: u.uid,
            displayName: clampStr(u.displayName || u.email || 'Aluno', 120),
            email: clampStr(u.email || '', 160),
            ...(u.photoURL ? { photoURL: clampStr(u.photoURL, 500) } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userRef, {
            displayName: clampStr(u.displayName || snap.data().displayName || 'Aluno', 120),
            ...(u.photoURL ? { photoURL: clampStr(u.photoURL, 500) } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.error('Falha ao sincronizar perfil:', err);
      }
    }

    if (
      u.emailVerified &&
      u.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    ) {
      return 'administrador';
    }

    try {
      const roleSnap = await getDoc(doc(db, 'roles', u.uid));
      if (roleSnap.exists()) {
        const r = roleSnap.data().role;
        if (r === 'administrador' || r === 'instrutor' || r === 'aluno') {
          return r;
        }
      }
    } catch {
      // Default to student role
    }
    return 'aluno';
  }, []);

  // ─── Load scoped student data (rule-enforced filters matching firestore.rules!) ───
  const loadStudentData = useCallback(async (u: User) => {
    setRegistrationsLoading(true);
    const [matRes, regRes, doubtRes, quizRes, attemptRes] =
      await Promise.allSettled([
        loadMaterialsForCourses(coursesRef.current.map((c) => c.id)),
        getDocs(
          query(
            collection(db, 'registrations'),
            where('userId', '==', u.uid),
            limit(50)
          )
        ),
        getDocs(
          query(
            collection(db, 'doubts'),
            where('userId', '==', u.uid),
            limit(100)
          )
        ),
        getDocs(
          query(
            collection(db, 'quizzes'),
            where('active', '==', true),
            limit(50)
          )
        ),
        getDocs(
          query(
            collection(db, 'quizAttempts'),
            where('userId', '==', u.uid),
            limit(100)
          )
        ),
      ]);

    if (auth.currentUser?.uid !== u.uid) return;

    const reportFailure = (collectionPath: string, reason: unknown) => {
      try {
        handleFirestoreError(reason, OperationType.LIST, collectionPath);
      } catch {
        notify(formatFriendlyFirestoreError(reason), 'error');
      }
    };

    if (matRes.status === 'fulfilled') {
      setMaterials(matRes.value);
    } else {
      reportFailure('materials', matRes.reason);
    }

    if (regRes.status === 'fulfilled') {
      setRegistrationsError(null);
      setMyRegistrations(
        regRes.value.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Registration, 'id'>),
        }))
      );
    } else {
      setRegistrationsError(formatFriendlyFirestoreError(regRes.reason));
      reportFailure('registrations', regRes.reason);
    }
    setRegistrationsLoading(false);

    if (doubtRes.status === 'fulfilled') {
      setMyDoubts(
        doubtRes.value.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Doubt, 'id'>),
        }))
      );
    } else {
      reportFailure('doubts', doubtRes.reason);
    }

    if (quizRes.status === 'fulfilled') {
      setActiveQuizzes(
        quizRes.value.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Quiz, 'id'>),
        }))
      );
    } else {
      reportFailure('quizzes', quizRes.reason);
    }

    if (attemptRes.status === 'fulfilled') {
      setMyAttempts(
        attemptRes.value.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<QuizAttempt, 'id'>),
        }))
      );
    } else {
      reportFailure('quizAttempts', attemptRes.reason);
    }
  }, [loadMaterialsForCourses, notify]);

  // ─── Load staff/admin data ───
  const loadStaffData = useCallback(async (adminFlag: boolean) => {
    try {
      const baseCalls = [
        getDocs(query(collection(db, 'registrations'), limit(200))),
        getDocs(query(collection(db, 'doubts'), limit(200))),
        getDocs(query(collection(db, 'quizzes'), limit(100))),
        getDocs(query(collection(db, 'quizAttempts'), limit(200))),
      ] as const;

      const [regSnap, doubtSnap, quizSnap, attemptSnap, remoteBackups] =
        await Promise.all([...baseCalls, loadCloudBackups()]);

      setAllRegistrations(
        regSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Registration, 'id'>),
        }))
      );
      setAllDoubts(
        doubtSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Doubt, 'id'>),
        }))
      );
      setAllQuizzes(
        quizSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Quiz, 'id'>),
        }))
      );
      setAllAttempts(
        attemptSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<QuizAttempt, 'id'>),
        }))
      );
      setCloudBackups(remoteBackups);

      if (adminFlag) {
        const [uSnap, rSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(200))),
          getDocs(query(collection(db, 'roles'), limit(200))),
        ]);
        setUsersList(uSnap.docs.map((d) => d.data() as UserProfile));
        setRolesList(rSnap.docs.map((d) => d.data() as UserRoleRecord));
      }
    } catch (err) {
      console.error('Erro ao carregar dados administrativos:', err);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await loadPublicData();
    if (user) {
      await loadStudentData(user);
      if (isStaff) {
        await loadStaffData(isAdmin);
      }
    }
  }, [loadPublicData, loadStudentData, loadStaffData, user, isStaff, isAdmin]);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setAuthError(null);
      }

      if (!currentUser) {
        setRole('aluno');
        setMaterials([]);
        setMyRegistrations([]);
        setDemoRegistrations([]);
        setRegistrationsLoading(false);
        setRegistrationsError(null);
        setMyDoubts([]);
        setActiveQuizzes([]);
        setMyAttempts([]);
        setAllRegistrations([]);
        setAllDoubts([]);
        setAllQuizzes([]);
        setAllAttempts([]);
        setUsersList([]);
        setRolesList([]);
        return;
      }

      setDemoRegistrations(loadStoredDemoRegistrations(currentUser.uid));
      setRegistrationsLoading(true);
      setRegistrationsError(null);

      // Run student data loading in parallel with role/profile resolution (no blocking waterfall)
      void loadStudentData(currentUser);
      void (async () => {
        const resolvedRole = await resolveRoleAndProfile(currentUser);
        setRole(resolvedRole);
        const adminNow =
          currentUser.emailVerified &&
          (currentUser.email?.toLowerCase() ===
            BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ||
            resolvedRole === 'administrador');
        const staffNow =
          adminNow ||
          (currentUser.emailVerified && resolvedRole === 'instrutor');
        if (staffNow) {
          await loadStaffData(adminNow);
        }
      })();
    });

    return unsubscribe;
  }, [resolveRoleAndProfile, loadStudentData, loadStaffData]);

  // Real-time listener for the signed-in student's Firestore registrations
  // Ensures "Meus cursos inscritos" updates instantly across tabs, browsers, and devices
  useEffect(() => {
    if (!user) return;
    const regQuery = query(
      collection(db, 'registrations'),
      where('userId', '==', user.uid),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      regQuery,
      (snap) => {
        setRegistrationsError(null);
        setMyRegistrations(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Registration, 'id'>),
          }))
        );
        setRegistrationsLoading(false);
      },
      (err) => {
        console.error('Erro ao sincronizar inscrições do aluno:', err);
        setRegistrationsError(formatFriendlyFirestoreError(err));
        setRegistrationsLoading(false);
      }
    );
    return unsubscribe;
  }, [user]);

  // Automatically migrate locally saved demo enrollments once matching cloud courses exist
  useEffect(() => {
    if (!user || !user.emailVerified || courses.length === 0 || demoRegistrations.length === 0) {
      return;
    }
    const existingActiveNormIds = new Set(
      myRegistrations
        .filter((r) => String(r.status || '').trim().toLowerCase() !== 'cancelada')
        .map((r) => normalizeCourseId(r.courseId))
    );

    const pendingToMigrate = demoRegistrations.filter((reg) => {
      if (reg.userId !== user.uid) return false;
      if (String(reg.status || '').trim().toLowerCase() === 'cancelada') return false;
      const normId = normalizeCourseId(reg.courseId);
      if (!normId || existingActiveNormIds.has(normId)) return false;
      const key = `${user.uid}:${normId}`;
      if (migratedDemoKeysRef.current.has(key)) return false;
      const targetCourse = courses.find(
        (c) => normalizeCourseId(c.id) === normId && !isDemoId(c.id) && c.status === 'Aberto'
      );
      return Boolean(targetCourse);
    });

    if (pendingToMigrate.length === 0) return;

    void (async () => {
      const migratedNormIds = new Set<string>();
      for (const reg of pendingToMigrate) {
        const normId = normalizeCourseId(reg.courseId);
        const key = `${user.uid}:${normId}`;
        migratedDemoKeysRef.current.add(key);
        const targetCourse = courses.find(
          (c) => normalizeCourseId(c.id) === normId && !isDemoId(c.id) && c.status === 'Aberto'
        );
        if (!targetCourse) continue;
        const cleanProtocol = /^[A-Z0-9-]+$/.test(reg.protocol) && reg.protocol.length >= 6
          ? reg.protocol.slice(0, 32)
          : `JEB2027-${Date.now().toString(36).toUpperCase().slice(-6)}`;
        const cleanName = clampStr(reg.fullName || user.displayName || user.email || 'Aluno', 120);
        const cleanEmail = clampStr(reg.email || user.email || '', 160);
        const cleanPhone = clampStr(reg.phone || '000000', 30);
        if (cleanName.length < 2 || cleanEmail.length < 3 || cleanPhone.length < 6) continue;
        const cleanChurch = clampStr(reg.church || '', 120);
        try {
          await addDoc(collection(db, 'registrations'), {
            protocol: cleanProtocol,
            userId: user.uid,
            courseId: targetCourse.id,
            courseTitle: clampStr(targetCourse.title || reg.courseTitle, 140),
            fullName: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            ...(cleanChurch ? { church: cleanChurch } : {}),
            lgpdAccepted: true,
            status: 'Confirmada',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          migratedNormIds.add(normId);
        } catch (err) {
          console.error('Falha ao migrar inscrição local para nuvem:', err);
          migratedDemoKeysRef.current.delete(key);
        }
      }
      if (migratedNormIds.size > 0) {
        setDemoRegistrations((prev) => {
          const next = prev.filter(
            (r) => !migratedNormIds.has(normalizeCourseId(r.courseId))
          );
          saveStoredDemoRegistrations(user.uid, next);
          return next;
        });
      }
    })();
  }, [user, courses, demoRegistrations, myRegistrations]);

  // Ensure student data is freshly hydrated whenever opening Área do Aluno
  useEffect(() => {
    if (activeView === 'student' && user) {
      void loadStudentData(user);
    }
  }, [activeView, user, loadStudentData]);

  const handleRegistrationCreated = useCallback(
    async (created?: Registration) => {
      if (created && user) {
        if (
          created.id.startsWith('demo-') ||
          created.courseId.startsWith('demo-')
        ) {
          const createdNormId = normalizeCourseId(created.courseId);
          setDemoRegistrations((prev) => {
            const withoutDup = prev.filter(
              (r) =>
                !(
                  normalizeCourseId(r.courseId) === createdNormId &&
                  String(r.status || '').trim().toLowerCase() !== 'cancelada' &&
                  String(created.status || '').trim().toLowerCase() !== 'cancelada'
                )
            );
            const next = [created, ...withoutDup];
            saveStoredDemoRegistrations(user.uid, next);
            return next;
          });
          return;
        }
        // Optimistic update so newly enrolled real course appears immediately
        setMyRegistrations((prev) => {
          const createdNormId = normalizeCourseId(created.courseId);
          const withoutDup = prev.filter(
            (r) =>
              r.id !== created.id &&
              !(
                normalizeCourseId(r.courseId) === createdNormId &&
                String(r.status || '').trim().toLowerCase() !== 'cancelada'
              )
          );
          return [created, ...withoutDup];
        });
      }
      await refreshAll();
    },
    [user, refreshAll]
  );

  const handleSignIn = async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setAuthSigningIn(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithGoogle();
      setUser(signedInUser);
      setAuthReady(true);
      notify('Sessão iniciada com sucesso.', 'success');
    } catch (err) {
      const message = formatFriendlyAuthError(err);
      setAuthError(message);
      notify(message, 'error');
    } finally {
      signingInRef.current = false;
      setAuthSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setActiveView('public');
      notify('Você saiu da sua conta com segurança.', 'success');
    } catch {
      notify('Não foi possível encerrar a sessão agora.', 'error');
    }
  };

  const handleJumpSection = (sectionId: string) => {
    const scrollNow = () => {
      if (sectionId === 'topo') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    if (activeView !== 'public') {
      setActiveView('public');
      setTimeout(scrollNow, 60);
    } else {
      scrollNow();
    }
  };

  const handleAnnouncementViewed = async (id: string) => {
    if (!user?.emailVerified) return;
    try {
      await updateDoc(doc(db, 'announcements', id), {
        viewsCount: increment(1),
      });
      setAnnouncements((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, viewsCount: (a.viewsCount || 0) + 1 } : a
        )
      );
    } catch {
      // Non-critical counter update
    }
  };

  // Real-time automatic backup mirror (debounced to protect Firestore write quota)
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const timer = setTimeout(() => {
      const stamped = saveLocalSiteConfig(siteConfig);
      const { payload, summary } = buildBackupPayload({
        siteConfig: stamped,
        courses: effectiveCourses,
        announcements: effectiveAnnouncements,
        materials: effectiveMaterials,
        quizzes: effectiveAdminQuizzes,
        registrationsCount: effectiveAdminRegistrations.length,
        doubtsCount: effectiveAdminDoubts.length,
      });
      const nowIso = new Date().toISOString();
      const autoSnap: BackupSnapshotRecord = {
        id: 'latest-auto',
        label: 'Salvamento automático em tempo real',
        kind: 'auto',
        createdAtIso: nowIso,
        createdByName: user?.displayName || 'Administrador',
        source: 'local',
        summary,
        payload,
      };
      setLocalBackups(saveLocalBackupSnapshot(autoSnap));
      setLastAutoBackupAtIso(nowIso);
    }, 1500);
    return () => clearTimeout(timer);
  }, [
    hasUnsavedChanges,
    siteConfig,
    effectiveCourses,
    effectiveAnnouncements,
    effectiveMaterials,
    effectiveAdminQuizzes,
    effectiveAdminRegistrations.length,
    effectiveAdminDoubts.length,
    user?.displayName,
  ]);

  const handleSiteConfigChange = (next: SiteConfig) => {
    const stamped: SiteConfig = {
      ...next,
      hero: {
        ...next.hero,
        title: normalizeHeroTitleOrdinal(next.hero.title),
      },
      updatedAtIso: new Date().toISOString(),
    };
    setSiteConfig(stamped);
    setHasUnsavedChanges(true);
  };

  const handleSaveAll = async () => {
    setSavingAll(true);
    try {
      const stamped = saveLocalSiteConfig(siteConfig);
      setSiteConfig(stamped);
      const { payload, summary } = buildBackupPayload({
        siteConfig: stamped,
        courses: effectiveCourses,
        announcements: effectiveAnnouncements,
        materials: effectiveMaterials,
        quizzes: effectiveAdminQuizzes,
        registrationsCount: effectiveAdminRegistrations.length,
        doubtsCount: effectiveAdminDoubts.length,
      });
      const nowIso = new Date().toISOString();
      const autoSnap: BackupSnapshotRecord = {
        id: 'latest-auto',
        label: 'Salvamento automático em tempo real',
        kind: 'auto',
        createdAtIso: nowIso,
        createdByName: user?.displayName || 'Administrador',
        source: 'local',
        summary,
        payload,
      };
      setLocalBackups(saveLocalBackupSnapshot(autoSnap));
      setLastAutoBackupAtIso(nowIso);

      if (user && isStaff) {
        const nextPointer = stamped.journey.manualPdfUrl || '';
        const prevPointer = lastCloudManualPdfPointerRef.current;
        const parsedNext = parseFirestorePdfPointer(nextPointer);

        if (parsedNext) {
          const localPdf = await loadLocalManualPdf();
          if (
            localPdf &&
            localPdf.versionId === parsedNext.versionId &&
            !localPdf.uploadedToCloud
          ) {
            await uploadManualPdfChunksToFirestore(localPdf, user.uid);
          }
        }

        await saveSiteConfigToFirestore(
          stamped,
          user.uid,
          user.displayName || 'Administrador'
        );

        if (
          prevPointer &&
          prevPointer !== nextPointer &&
          parseFirestorePdfPointer(prevPointer)
        ) {
          await deleteManualPdfChunksFromFirestore(prevPointer);
        }
        lastCloudManualPdfPointerRef.current = nextPointer;

        const cloudSnap = await saveCloudBackupSnapshot(
          {
            id: 'latest-auto',
            label: 'Salvamento automático em tempo real',
            kind: 'auto',
            payload,
            summary,
          },
          user.uid,
          user.displayName || 'Administrador'
        );
        setCloudBackups((prev) => [
          cloudSnap,
          ...prev.filter((b) => b.id !== 'latest-auto'),
        ]);
      }

      setHasUnsavedChanges(false);
      setLastSavedAtIso(nowIso);
      notify(
        user && isStaff
          ? 'Todas as alterações foram salvas localmente e na nuvem!'
          : 'Todas as alterações foram salvas com sucesso!',
        'success'
      );
    } catch (err) {
      notify(formatFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingAll(false);
    }
  };

  const handleCreateManualBackup = async (label: string) => {
    const stamped = saveLocalSiteConfig(siteConfig);
    const { payload, summary } = buildBackupPayload({
      siteConfig: stamped,
      courses: effectiveCourses,
      announcements: effectiveAnnouncements,
      materials: effectiveMaterials,
      quizzes: effectiveAdminQuizzes,
      registrationsCount: effectiveAdminRegistrations.length,
      doubtsCount: effectiveAdminDoubts.length,
    });
    const nowIso = new Date().toISOString();
    const localRecord: BackupSnapshotRecord = {
      id: `manual-${Date.now()}`,
      label,
      kind: 'manual',
      createdAtIso: nowIso,
      createdByName: user?.displayName || 'Administrador',
      source: 'local',
      summary,
      payload,
    };
    setLocalBackups(saveLocalBackupSnapshot(localRecord));

    if (user && isStaff) {
      try {
        const cloudRec = await saveCloudBackupSnapshot(
          { label, kind: 'manual', payload, summary },
          user.uid,
          user.displayName || 'Administrador'
        );
        setCloudBackups((prev) => [cloudRec, ...prev]);
        notify('Backup manual salvo localmente e na nuvem!', 'success');
        return;
      } catch (err) {
        notify(formatFriendlyFirestoreError(err), 'error');
        return;
      }
    }
    notify('Backup manual salvo com sucesso!', 'success');
  };

  const handleRestoreBackup = async (snapshot: BackupSnapshotRecord) => {
    const restored = saveLocalSiteConfig(snapshot.payload.siteConfig);
    setSiteConfig(restored);
    setHasUnsavedChanges(false);
    setLastSavedAtIso(new Date().toISOString());

    if (user && isStaff) {
      try {
        await saveSiteConfigToFirestore(
          restored,
          user.uid,
          user.displayName || 'Administrador'
        );
      } catch {
        // Local restore already applied
      }
    }
    notify(`Backup "${snapshot.label}" restaurado com sucesso!`, 'success');
  };

  const handleImportBackupPayload = async (payload: BackupPayload) => {
    const restored = saveLocalSiteConfig(payload.siteConfig);
    setSiteConfig(restored);
    setHasUnsavedChanges(false);
    setLastSavedAtIso(new Date().toISOString());
    if (user && isStaff) {
      try {
        await saveSiteConfigToFirestore(
          restored,
          user.uid,
          user.displayName || 'Administrador'
        );
      } catch {
        // Local restore already applied
      }
    }
  };

  const handleDeleteBackup = async (snapshot: BackupSnapshotRecord) => {
    if (snapshot.source === 'local') {
      setLocalBackups(deleteLocalBackupSnapshot(snapshot.id));
      notify('Cópia local removida.', 'success');
      return;
    }
    if (user && isAdmin) {
      try {
        await deleteCloudBackupSnapshot(snapshot.id);
        setCloudBackups((prev) => prev.filter((b) => b.id !== snapshot.id));
        notify('Backup da nuvem removido.', 'success');
      } catch (err) {
        notify(formatFriendlyFirestoreError(err), 'error');
      }
    }
  };

  const mergedBackups = [...cloudBackups, ...localBackups].sort((a, b) =>
    b.createdAtIso.localeCompare(a.createdAtIso)
  );

  const handleRequestNavigateView = (view: ActiveView) => {
    if (view === 'admin' && !adminUnlocked) {
      setAdminGateOpen(true);
      return;
    }
    if (view === 'instructor' && !instructorUnlocked) {
      setAdminGateOpen(true);
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitAdmin = () => {
    setAdminUnlocked(false);
    setActiveView('public');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('Você saiu do Painel do Administrador.', 'success');
  };

  const handleExitInstructor = () => {
    setInstructorUnlocked(false);
    setActiveView('public');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('Você saiu do Painel do Instrutor.', 'success');
  };

  return (
    <div
      translate="no"
      className="notranslate min-h-screen flex flex-col bg-[#FAF9F6] text-[#17201B]"
    >
      <Header
        activeView={activeView}
        isSignedIn={Boolean(user)}
        isStaff={isStaff}
        onNavigateView={handleRequestNavigateView}
        onJumpSection={handleJumpSection}
      />

      <div className="flex-1">
        {!authReady ? (
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-24 text-center text-sm text-[#66736C]">
            Carregando portal…
          </div>
        ) : activeView === 'student' ? (
          <StudentArea
            user={user}
            role={role}
            isStaff={isStaff}
            courses={effectiveCourses}
            registrations={effectiveStudentRegistrations}
            registrationsLoading={registrationsLoading}
            registrationsError={registrationsError}
            announcements={effectiveAnnouncements}
            materials={effectiveMaterials}
            doubts={effectiveStudentDoubts}
            quizzes={effectiveActiveQuizzes}
            attempts={myAttempts}
            onSignIn={handleSignIn}
            authSigningIn={authSigningIn}
            authError={authError}
            onSignOut={handleSignOut}
            onNavigateView={handleRequestNavigateView}
            onJumpToRegister={() => handleJumpSection('inscricao')}
            onRefreshStudentData={async () => {
              if (user) {
                await loadStudentData(user);
                if (isStaff) await loadStaffData(isAdmin);
              }
            }}
            onAnnouncementViewed={handleAnnouncementViewed}
            onNotify={notify}
          />
        ) : activeView === 'admin' && adminUnlocked ? (
          <AdminPanel
            key="admin"
            mode="admin"
            user={user}
            role={role}
            isAdmin={isAdmin}
            isStaff={isStaff}
            siteConfig={siteConfig}
            hasUnsavedChanges={hasUnsavedChanges}
            savingAll={savingAll}
            lastSavedAtIso={lastSavedAtIso}
            lastAutoBackupAtIso={lastAutoBackupAtIso}
            backups={mergedBackups}
            courses={effectiveCourses}
            registrations={effectiveAdminRegistrations}
            usingSimulatedRegistrations={allRegistrations.length === 0}
            announcements={effectiveAnnouncements}
            materials={effectiveMaterials}
            doubts={effectiveAdminDoubts}
            quizzes={effectiveAdminQuizzes}
            attempts={effectiveAdminAttempts}
            usersList={usersList}
            rolesList={rolesList}
            onSiteConfigChange={handleSiteConfigChange}
            onSaveAll={handleSaveAll}
            onCreateManualBackup={handleCreateManualBackup}
            onRestoreBackup={handleRestoreBackup}
            onDeleteBackup={handleDeleteBackup}
            onImportBackupPayload={handleImportBackupPayload}
            onExitAdmin={handleExitAdmin}
            onSignIn={handleSignIn}
            authSigningIn={authSigningIn}
            authError={authError}
            onNavigateView={handleRequestNavigateView}
            onRefreshAll={refreshAll}
            onNotify={notify}
          />
        ) : activeView === 'instructor' && instructorUnlocked ? (
          <AdminPanel
            key="instructor"
            mode="instructor"
            user={user}
            role={role}
            isAdmin={isAdmin}
            isStaff={isStaff}
            siteConfig={siteConfig}
            hasUnsavedChanges={false}
            savingAll={false}
            lastSavedAtIso={null}
            lastAutoBackupAtIso={null}
            backups={[]}
            courses={effectiveCourses}
            registrations={effectiveAdminRegistrations}
            usingSimulatedRegistrations={allRegistrations.length === 0}
            announcements={effectiveAnnouncements}
            materials={effectiveMaterials}
            doubts={effectiveAdminDoubts}
            quizzes={effectiveAdminQuizzes}
            attempts={effectiveAdminAttempts}
            usersList={[]}
            rolesList={[]}
            onSiteConfigChange={() => {}}
            onSaveAll={async () => {}}
            onCreateManualBackup={async () => {}}
            onRestoreBackup={async () => {}}
            onDeleteBackup={async () => {}}
            onImportBackupPayload={async () => {}}
            onExitAdmin={handleExitInstructor}
            onSignIn={handleSignIn}
            authSigningIn={authSigningIn}
            authError={authError}
            onNavigateView={handleRequestNavigateView}
            onRefreshAll={refreshAll}
            onNotify={notify}
          />
        ) : activeView === 'guide' ? (
          <GuidePage
            siteConfig={siteConfig}
            onNavigateView={handleRequestNavigateView}
            onJumpSection={handleJumpSection}
            onNotify={notify}
          />
        ) : (
          <PublicPortal
            siteConfig={siteConfig}
            courses={effectiveCourses}
            announcements={effectiveAnnouncements}
            materials={effectiveMaterials}
            doubts={effectivePublicDoubts}
            quizzes={effectiveActiveQuizzes}
            user={user}
            myRegistrations={effectiveStudentRegistrations}
            selectedCourseId={resolvedSelectedCourseId}
            loadingData={loadingPublic}
            onSelectCourse={setSelectedCourseId}
            onSignIn={handleSignIn}
            authSigningIn={authSigningIn}
            authError={authError}
            onNavigateView={handleRequestNavigateView}
            onOpenLgpd={() => setLgpdOpen(true)}
            onRegistrationCreated={handleRegistrationCreated}
            onAnnouncementViewed={handleAnnouncementViewed}
            isStaff={isStaff}
            onNotify={notify}
          />
        )}
      </div>

      <Footer
        siteConfig={siteConfig}
        onNavigateView={handleRequestNavigateView}
        onJumpSection={handleJumpSection}
        onOpenLgpd={() => setLgpdOpen(true)}
        onOpenAdminGate={() => setAdminGateOpen(true)}
      />

      <AdminAccessModal
        open={adminGateOpen}
        onClose={() => setAdminGateOpen(false)}
        onUnlocked={(panelRole) => {
          setAdminGateOpen(false);
          if (panelRole === 'instructor') {
            setAdminUnlocked(false);
            setInstructorUnlocked(true);
            setActiveView('instructor');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            notify('Painel do Instrutor desbloqueado.', 'success');
          } else {
            setInstructorUnlocked(false);
            setAdminUnlocked(true);
            setActiveView('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            notify('Painel do Administrador desbloqueado.', 'success');
          }
        }}
      />

      <LgpdModal open={lgpdOpen} onClose={() => setLgpdOpen(false)} />

      {/* Accessible Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-white border border-[#E3E0D8] rounded-xl shadow-lg px-4 py-3.5 flex items-start gap-3"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2
              className="w-5 h-5 text-[#1B5E3C] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <AlertCircle
              className="w-5 h-5 text-[#991B1B] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <p className="text-sm text-[#17201B] leading-snug flex-1">
            {toast.message}
          </p>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fechar aviso"
            className="text-[#66736C] hover:text-[#17201B] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalShell />
    </ErrorBoundary>
  );
}
