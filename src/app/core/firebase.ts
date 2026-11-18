import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { environment } from '../../environments/environment';

export const app = initializeApp(environment.firebase);
export const auth = getAuth(app);

auth.languageCode = 'pt-BR';

if (environment.emulador) {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
}
