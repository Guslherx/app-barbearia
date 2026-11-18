// Service worker do app: o do Angular (cache/offline) + Background Sync.
importScripts('./ngsw-worker.js');

// Disparado pelo navegador quando a internet volta, depois de um agendamento feito offline.
self.addEventListener('sync', (event) => {
  if (event.tag === 'reservas') {
    event.waitUntil(avisarApp());
  }
});

async function avisarApp() {
  const abertos = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (abertos.length) {
    // App aberto: ele envia o agendamento guardado (precisa do login do usuário).
    abertos.forEach((c) => c.postMessage({ tipo: 'sync-reservas' }));
    return;
  }
  // App fechado: avisa para abrir e concluir.
  await self.registration.showNotification('Barbearia VIP 💈', {
    body: 'A internet voltou! Abra o app para concluir seu agendamento.',
    icon: 'assets/icons/icon-192x192.png',
    badge: 'assets/icons/icon-96x96.png',
    data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url: '/servicos' } } },
  });
}
