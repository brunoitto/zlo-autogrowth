'use client';

import { useSyncExternalStore } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

const chave = 'zlo-menu-recolhido';
const evento = 'zlo-menu-alterado';
let preferencia = false;
let storageBloqueado = false;

function ler() {
  if (storageBloqueado) return preferencia;
  try { preferencia = localStorage.getItem(chave) === 'sim'; } catch { /* Mantém a escolha em memória se o navegador bloquear o storage. */ }
  return preferencia;
}
function observar(atualizar: () => void) {
  window.addEventListener('storage', atualizar);
  window.addEventListener(evento, atualizar);
  return () => {
    window.removeEventListener('storage', atualizar);
    window.removeEventListener(evento, atualizar);
  };
}

export function useMenuRecolhido() {
  const recolhido = useSyncExternalStore(observar, ler, () => false);
  function alternar() {
    preferencia = !recolhido;
    try { localStorage.setItem(chave, preferencia ? 'sim' : 'nao'); } catch { storageBloqueado = true; /* A navegação continua funcionando sem persistência. */ }
    window.dispatchEvent(new Event(evento));
  }
  return { recolhido, alternar };
}

export function SidebarToggle({ recolhido, onToggle }: { recolhido: boolean; onToggle: () => void }) {
  const Icon = recolhido ? PanelLeftOpen : PanelLeftClose;
  const rotulo = recolhido ? 'Expandir menu' : 'Recolher menu';
  return <button type="button" className="ws-sidebar-toggle" onClick={onToggle} title={rotulo} aria-label={rotulo} aria-expanded={!recolhido} aria-controls="workspace-navigation"><Icon size={20}/><span>{rotulo}</span></button>;
}
