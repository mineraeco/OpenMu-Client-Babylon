import { observer } from 'mobx-react-lite';

import logoUrl from './mekka-mu-online-classica.png';

export function isMekkaHost(allowLocal = false) {
  const hostname = globalThis.location?.hostname;
  return hostname === 'mekkamu.online' || hostname === 'www.mekkamu.online'
    || (allowLocal && (hostname === 'localhost' || hostname === '127.0.0.1'));
}

export const MekkaLogo = observer(({ className, allowLocal }: { className?: string; allowLocal?: boolean }) => {
  if (!isMekkaHost(allowLocal)) return null;

  return <img className={className} src={logoUrl} alt="Mekka Mu Online" width={1536} height={1024} draggable={false} />;
});
