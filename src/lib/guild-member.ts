import { useEffect, useState } from 'react';

const KEY = 'guilda-member';
export const GUILD_MEMBER_EVENT = 'guilda:member';

export function isGuildMember(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function grantGuildMember() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* storage cheio ou bloqueado */
  }
  window.dispatchEvent(new Event(GUILD_MEMBER_EVENT));
}

export function useGuildMember() {
  const [member, setMember] = useState(false);

  useEffect(() => {
    const sync = () => setMember(isGuildMember());
    sync();
    window.addEventListener(GUILD_MEMBER_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(GUILD_MEMBER_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return member;
}
