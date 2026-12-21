import { useState } from 'react';
import { Hero } from '@/modules/hero';
import { ServerConfig } from '@/modules/servers/serverConfig';
import { RankingMenu } from './ranking';
import { BuffBar } from '../buff_bar';
import { observer } from 'mobx-react-lite';
import { GameOptions, setGameOption, uiScaleFactor } from '@/controllers/settings';
import { Ecs } from '@/ecs/current';
import { i18n, t } from '@/i18n';
import { MuWindows } from '@/controllers/interface';
import { useEventBus } from '@/controllers/interface/hooks';
import { isKey } from '@/controllers/interface/keyBindings';
import { playUiSound } from '@/controllers/sound/sfx';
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
import { CharacterStatus, EquippedPetLife, SummonLife } from './characterStatus';
import { QuestTracker } from '../../windows/quests/tracker';
import { ShopDialog } from './shop';
import { SpotsMenu } from './spots';
import { WardrobeMenu } from './wardrobe';
import { toggleWardrobe, wardrobeState } from '@/modules/hero/wardrobe';
import { ColiseumMenu } from './coliseum';
import { coliseumOpen, toggleColiseum } from '@/modules/events/coliseum';
import { MINIMAP_COLLAPSED_HEIGHT } from '../minimap/corner';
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
  const [showSpots, setSpots] = useState(false);
  const collapsed = GameOptions.communityRailCollapsed;
  const eventsEnabled = moduleOn('events') && GameOptions.eventTimers;
  const rankingEnabled = serverSetting('vipMembership');
  useEventBus('keyPressed', key => {
    if (!rankingEnabled) return;
    // The same key arranges the bag while it is open.
    const arranges = isKey('sortInventory', key) && MuWindows.isOpen('inventory');
    if (isKey('spots', key) && !arranges) {
      setSpots(open => !open);
      playUiSound('click');
    }
    if (isKey('ranking', key)) {
      setRanking(open => !open);
      playUiSound('click');
    }
  });
  const scale = uiScaleFactor(GameOptions.uiScale);
  const minimap = GameOptions.minimapCollapsed ? MINIMAP_COLLAPSED_HEIGHT : MINIMAP_SLOT_HEIGHT;
  const top = MINIMAP_SLOT_TOP + (GameOptions.minimapCorner ? (minimap + 6) * scale : 0);
  return <>
    <div className="community-top">
      <div className="community-character-column"><CharacterStatus /><EquippedPetLife /><SummonLife /><QuestTracker inline /></div>
      <div className="community-support">{moduleOn('mu_helper') && <MuHelperButtons inline />}<BuffBar inline /></div>
    </div>
    <aside className={collapsed ? 'community-rail is-collapsed' : 'community-rail'} style={{ top, maxHeight: `calc(100% - ${top + 8}px)` }} onPointerDown={e => e.stopPropagation()}>
      <button type="button" className="rail-collapse" aria-expanded={!collapsed} aria-controls="community-actions"
        aria-label={t(collapsed ? 'spots.railOpen' : 'spots.railClose')} title={t(collapsed ? 'spots.railOpen' : 'spots.railClose')}
        onClick={() => setGameOption('communityRailCollapsed', !collapsed)}>{collapsed ? '◂' : '▸'}</button>
      <div className="community-actions" id="community-actions" hidden={collapsed}>
        {moduleOn('marketplace') && <button type="button" aria-expanded={marketSession.current.open} onClick={() => {
          if (ItemShop.open) ItemShop.close();
          toggleMarketplace();
        }}><i aria-hidden="true">⚖</i>{t('marketplace.title')}{marketSession.current.pendingSales > 0 && <b className="market-sale-badge" aria-label={t('marketplace.saleNotice')}>!</b>}</button>}
        {moduleOn('item_shop') && <button type="button" className="wcoin-shop-shortcut" aria-expanded={ItemShop.open} onClick={() => {
          if (marketSession.current.open) toggleMarketplace();
          ItemShop.toggle();
        }}><i aria-hidden="true">◇</i>{serverSetting('wcoinOnlyShop') ? `${t('shop.title')} WCoin` : t('bottomBar.itemShop')}</button>}
        {rankingEnabled && <button className="rail-menu" type="button" aria-expanded={wardrobeState() !== null} aria-controls="community-wardrobe"
          onClick={() => toggleWardrobe()}><i aria-hidden="true">✦</i>{t('wardrobe.title')}</button>}
        {rankingEnabled && <button className="rail-menu" type="button" aria-expanded={showSpots} aria-controls="community-spots"
          onClick={() => setSpots(open => !open)}><i aria-hidden="true">⌖</i>{t('spots.title')}</button>}
        {rankingEnabled && <button className="rail-menu" type="button" aria-expanded={coliseumOpen()} aria-controls="community-coliseum"
          onClick={() => toggleColiseum()}><i aria-hidden="true">⚔</i>{t('event.coliseumTitle')}</button>}
        {rankingEnabled && <button className="rail-menu" type="button" aria-expanded={showRanking} aria-controls="community-ranking"
          onClick={() => setRanking(open => !open)}><i aria-hidden="true">♜</i>{t('ranking.title')}</button>}
        {eventsEnabled && <button className="rail-menu" type="button" aria-expanded={showEvents} aria-controls="community-events"
          onClick={() => setEvents(open => !open)}><i aria-hidden="true">◷</i>{t('gm.section.events')}</button>}
        {eventsEnabled && <div className="rail-event-preview" ref={setEventHost} />}
      </div>
    </aside>
    {eventsEnabled && <CommunityEvents host={eventHost} scope={scope} open={showEvents} onClose={() => setEvents(false)} />}
    {rankingEnabled && showRanking && <RankingMenu onClose={() => setRanking(false)} />}
    {rankingEnabled && showSpots && <SpotsMenu onClose={() => setSpots(false)} />}
    {rankingEnabled && coliseumOpen() && <ColiseumMenu onClose={() => toggleColiseum(false)} />}
    {moduleOn('item_shop') && ItemShop.open && <ShopDialog />}
    {rankingEnabled && <WardrobeMenu />}
    {isMekkaHost(true) && <ReleaseNotes language={i18n.language} />}
  </>;
});
