// Firestore fica num arquivo separado para ser carregado só depois do login
// (deixa a tela de login mais leve).
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { app } from './firebase';

// Cache local (IndexedDB): os dados já vistos continuam aparecendo sem internet (modo avião).
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (environment.emulador) {
  connectFirestoreEmulator(db, 'localhost', 8080);
}
