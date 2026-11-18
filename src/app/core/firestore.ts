// Firestore fica num arquivo separado para ser carregado só depois do login
// (deixa a tela de login mais leve).
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { app } from './firebase';

export const db = getFirestore(app);

if (environment.emulador) {
  connectFirestoreEmulator(db, 'localhost', 8080);
}
