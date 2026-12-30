import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { OperationType } from '../types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'portal.estudobiblico2027@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.languageCode = 'pt-BR';

// Keep Google login persisted across refreshes/restarts so users only connect once per browser/device.
// Must run at module init (NOT awaited before signInWithPopup) to preserve browser popup user-gesture checks.
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore when browser blocks persistent storage
});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export function getFirebaseErrorCode(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }
  const raw = error instanceof Error ? error.message : String(error);
  const match = raw.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : '';
}

export function formatFriendlyAuthError(error: unknown): string {
  const code = getFirebaseErrorCode(error);
  const raw = error instanceof Error ? error.message : String(error);
  const currentHost =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'este domínio';

  if (code) {
    console.error('Firebase Auth Error:', code, error);
  }

  switch (code) {
    case 'auth/unauthorized-domain':
      return `O domínio "${currentHost}" ainda não está autorizado para login Google no Firebase. Adicione-o em Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login do Google. Libere pop-ups para este site na barra de endereço e clique novamente.';
    case 'auth/popup-closed-by-user':
      return 'A janela de login do Google foi fechada antes da conclusão. Clique novamente para entrar.';
    case 'auth/cancelled-popup-request':
      return 'Já existe uma tentativa de login aberta. Conclua ou feche a janela anterior e tente novamente.';
    case 'auth/operation-not-allowed':
      return 'O login com Google está desativado no Firebase Console. Ative o provedor Google em Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Não foi possível conectar ao Google agora. Verifique sua internet ou se algum bloqueador (Brave Shields/AdBlock) está impedindo o login.';
    case 'auth/web-storage-unsupported':
    case 'auth/internal-error':
      return 'Seu navegador bloqueou cookies ou armazenamento necessários para autenticar com o Google. Desative o bloqueio rígido de cookies neste site ou tente em Chrome, Edge ou Firefox.';
    case 'auth/user-disabled':
      return 'Esta conta Google foi desativada para acesso ao portal. Entre em contato com a coordenação.';
    case 'auth/account-exists-with-different-credential':
      return 'Esta conta já está vinculada a outro método de acesso.';
    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
      return 'A configuração de autenticação deste aplicativo não está autorizada. Verifique as credenciais do Firebase.';
    default:
      if (raw.includes('popup-closed-by-user')) {
        return 'A janela de login do Google foi fechada antes da conclusão. Clique novamente para entrar.';
      }
      if (raw.includes('popup-blocked')) {
        return 'O navegador bloqueou a janela de login do Google. Libere pop-ups para este site na barra de endereço e clique novamente.';
      }
      if (raw.includes('unauthorized-domain')) {
        return `O domínio "${currentHost}" ainda não está autorizado para login Google no Firebase. Adicione-o em Firebase Console → Authentication → Settings → Authorized domains.`;
      }
      return 'Não foi possível concluir a autenticação com o Google agora. Tente novamente em instantes.';
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyFirestoreError(error: unknown): string {
  const authCode = getFirebaseErrorCode(error);
  if (authCode.startsWith('auth/')) {
    return formatFriendlyAuthError(error);
  }
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('Quota exceeded')) {
    return 'A cota diária de uso do banco de dados foi atingida. Tente novamente após a renovação diária.';
  }
  if (
    raw.includes('Missing or insufficient permissions') ||
    raw.includes('permission-denied')
  ) {
    return 'Você não tem permissão para realizar esta ação com a conta atual. Verifique se entrou com um e-mail verificado.';
  }
  if (raw.includes('offline') || raw.includes('network')) {
    return 'Sem conexão com o servidor. Verifique sua internet e tente novamente.';
  }
  if (raw.includes('popup-closed-by-user')) {
    return 'A janela de login do Google foi fechada antes da conclusão. Clique novamente para entrar.';
  }
  return 'Não foi possível concluir a operação agora. Tente novamente em instantes.';
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function safeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const random = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}-${Date.now()}-${random}`.slice(0, 120);
}

export function generateProtocol(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `JEB2027-${suffix}`;
}

export function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
