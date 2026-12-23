// Conexión con Firebase: login y base de datos.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

const config = window.FIREBASE_CONFIG || {};
const configurado = config.apiKey && config.apiKey !== 'PEGA_AQUI';

if (!configurado) {
  window.PlannerCloud = { activo: false };
} else {
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  auth.languageCode = 'es';
  const db = F.initializeFirestore(app, {
    localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
  });

  // Cada usuario tiene sus propias carpetas: usuarios/{uid}/tareas y /eventos
  const carpeta = (nombre) => F.collection(db, 'usuarios', auth.currentUser.uid, nombre);
  const documento = (nombre, id) => F.doc(carpeta(nombre), String(id));

  window.PlannerCloud = {
    activo: true,
    alCambiarUsuario: (cb) => A.onAuthStateChanged(auth, cb),
    google: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    entrar: (correo, clave) => A.signInWithEmailAndPassword(auth, correo, clave),
    registrar: (correo, clave) => A.createUserWithEmailAndPassword(auth, correo, clave),
    recuperar: (correo) => A.sendPasswordResetEmail(auth, correo),
    escuchar: (nombre, cb, alFallar) => F.onSnapshot(
      carpeta(nombre),
      (s) => cb(s.docs.map((d) => d.data()).sort((a, b) => a.id - b.id)),
      alFallar,
    ),
    guardar: (nombre, item) => F.setDoc(documento(nombre, item.id), item),
    borrar: (nombre, id) => F.deleteDoc(documento(nombre, id)),
    subir: (nombre, items) => {
      const lotes = [];
      for (let i = 0; i < items.length; i += 450) {
        const lote = F.writeBatch(db);
        items.slice(i, i + 450).forEach((it) => lote.set(documento(nombre, it.id), it));
        lotes.push(lote.commit());
      }
      return Promise.all(lotes);
    },
    salir: async () => {
      // Espera a que suba lo pendiente antes de borrar la copia local
      const subido = await Promise.race([
        F.waitForPendingWrites(db).then(() => true),
        new Promise((r) => setTimeout(() => r(false), 4000)),
      ]);
      if (!subido && !confirm('Hay cambios sin subir (¿sin internet?). Si sales ahora se pueden perder. ¿Salir?')) return;
      await A.signOut(auth);
      try {
        await F.terminate(db);
        await F.clearIndexedDbPersistence(db); // para que no queden datos en un equipo compartido
      } catch (e) { console.warn('No se pudo limpiar la copia local', e); }
      location.reload();
    },
  };
}
