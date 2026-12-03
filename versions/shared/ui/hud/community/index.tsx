import { useState } from 'react';
import { Hero } from '@/modules/hero';
import { ServerConfig } from '@/modules/servers/serverConfig';
import { RankingMenu } from './ranking';
import { BuffBar } from '../buff_bar';
import { observer } from 'mobx-react-lite';
import { GameOptions, uiScaleFactor } from '@/controllers/settings';
import { Ecs } from '@/ecs/current';
import { i18n, t } from '@/i18n';
import { isMekkaHost } from '../../pages/mekkaLogo';
import { ReleaseNotes } from './releaseNotes';
import { ItemShop } from '@/modules/item_shop';
import { toggleMarketplace } from '@/modules/marketplace/gameBridge';
import { marketSession } from '@/modules/marketplace/state';
import { moduleOn } from '@/modules/module';
import { serverSetting } from '@/modules/servers/serverManifest';
import { CommunityEvents } from '../../windows/events/eventTimers';
import { MINIMAP_SLOT_HEIGHT, MINIMAP_SLOT_TOP } from '../../windows/events/layout';
import { MuHelperButtons } from '../mu_helper_buttons';
import { CharacterStatus, EquippedPetLife } from './characterStatus';
import { QuestTracker } from '../../windows/quests/tracker';
import { ShopDialog } from './shop';
import './style.less';

export const CommunityHud = observer(() => {
  if (!serverSetting('communityHud') || !Ecs.world?.playerEntity) return null;
  const scope = JSON.stringify([ServerConfig.activeId, Hero.name]);
  return <InWorldHud key={scope} scope={scope} />;
});

const InWorldHud = observer(function InWorldHud({ scope }: { scope: string }) {
  const [eventHost, setEventHost] = useState<HTMLDivElement | null>(null);
  const [showEvents, setEvents] = useState(false);
  const [showRanking, setRanking] = useState(false);
  const eventsEnabled = moduleOn('events') && GameOptions.eventTimers;
  const rankingEnabled = serverSetting('vipMembership');
  const scale = uiScaleFactor(GameOptions.uiScale);
  const top = MINIMAP_SLOT_TOP + (GameOptions.minimapCorner ? (MINIMAP_SLOT_HEIGHT + 6) * scale : 0);
  return <>
    <div className="community-top">
      <div className="community-character-column"><CharacterStatus /><EquippedPetLife /><QuestTracker inline /></div>
      <div className="community-support">{moduleOn('mu_helper') && <MuHelperButtons inline />}<BuffBar inline /></div>
    </div>
    <aside className="community-rail" style={{ top, maxHeight: `calc(100% - ${top + 8}px)` }} onPointerDown={e => e.stopPropagation()}>
      <div className="community-actions">
        {moduleOn('marketplace') && <button type="button" aria-expanded={marketSession.current.open} onClick={() => {
          if (ItemShop.open) ItemShop.close();
          toggleMarketplace();
        }}><i aria-hidden="true">⚖</i>{t('marketplace.title')}{marketSession.current.pendingSales > 0 && <b className="market-sale-badge" aria-label={t('marketplace.saleNotice')}>!</b>}</button>}
        {moduleOn('item_shop') && <button type="button" className="wcoin-shop-shortcut" aria-expanded={ItemShop.open} onClick={() => {
          if (marketSession.current.open) toggleMarketplace();
          ItemShop.toggle();
        }}><i aria-hidden="true">◇</i>{serverSetting('wcoinOnlyShop') ? `${t('shop.title')} WCoin` : t('bottomBar.itemShop')}</button>}
        {rankingEnabled && <button className="rail-menu" type="button" aria-expanded={showRanking} aria-controls="community-ranking"
          onClick={() => setRanking(open => !open)}><i aria-hidden="true">♜</i>Ranking</button>}
        {eventsEnabled && <button className="rail-menu" type="button" aria-expanded={showEvents} aria-controls="community-events"
          onClick={() => setEvents(open => !open)}><i aria-hidden="true">◷</i>{t('gm.section.events')}</button>}
        {eventsEnabled && <div className="rail-event-preview" ref={setEventHost} />}
      </div>
    </aside>
    {eventsEnabled && <CommunityEvents host={eventHost} scope={scope} open={showEvents} onClose={() => setEvents(false)} />}
    {rankingEnabled && showRanking && <RankingMenu onClose={() => setRanking(false)} />}
    {moduleOn('item_shop') && ItemShop.open && <ShopDialog />}
    {isMekkaHost(true) && <ReleaseNotes language={i18n.language} />}
  </>;
});
