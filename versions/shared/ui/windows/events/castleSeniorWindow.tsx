import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { t, type TextKey } from '@/i18n';
import { Economy } from '@/modules/economy/economy';
import { monsterDisplayName } from '@versions/shared/monsters/monstersDatabase';
import {
  buyDefense,
  castleSenior,
  closeCastleSenior,
  closeLandOfTrialsGuard,
  enterLandOfTrials,
  landOfTrialsGuard,
  MAXIMUM_HUNT_FEE,
  MAXIMUM_PERCENT_TAX,
  nextUpgrade,
  refreshCastleSenior,
  repairDefense,
  setLandOfTrialsPublic,
  setTax,
  upgradeDefense,
  upgradeKinds,
  upgradeLevel,
  withdrawTribute,
  type DefenseNpc,
  type TaxKind,
} from '@/modules/events/castleSenior';
import { NpcPanel } from '../_shared/npcPanel';

/**
 * MekkaMU: the Senior's castle management (NPC 223) and the Land of Trials guard (NPC 220). The state
 * lives in `src/modules/events/castleSenior.ts`; the server checks that the hero is the owner guild's
 * master (or an assistant, for the defenses) and answers with the result.
 */

const zen = (value: number) => value.toLocaleString();

const TaxRow = observer(({ kind, current }: { kind: TaxKind; current: number | null }) => {
  const max = kind === 'hunt' ? MAXIMUM_HUNT_FEE : MAXIMUM_PERCENT_TAX;
  const [value, setValue] = useState('');
  return <div className="castle-senior-row">
    <span>{t(`castleSenior.tax.${kind}` as TextKey)}{current !== null ? `: ${kind === 'hunt' ? zen(current) : `${current}%`}` : ''}</span>
    <input type="number" min={0} max={max} step={kind === 'hunt' ? 10_000 : 1} value={value}
      placeholder={`0 - ${zen(max)}`} onChange={e => setValue(e.target.value)} />
    <button type="button" disabled={value === ''} onClick={() => { setTax(kind, Number(value)); setValue(''); }}>
      {t('castleSenior.save')}
    </button>
  </div>;
});

const DefenseRow = observer(({ npc }: { npc: DefenseNpc }) => {
  const name = monsterDisplayName(npc.number);
  if (!npc.alive) {
    return <li><span>{name} #{npc.index}</span><small>{t('castleSenior.destroyed')}</small>
      <button type="button" onClick={() => buyDefense(npc)}>{t('castleSenior.buy')}</button></li>;
  }
  return <li>
    <span>{name} #{npc.index}</span>
    <small>HP {zen(npc.hp)} / {zen(npc.maxHp)}</small>
    <div className="castle-senior-upgrades">
      <button type="button" disabled={npc.hp >= npc.maxHp} onClick={() => repairDefense(npc)}>{t('castleSenior.repair')}</button>
      {upgradeKinds(npc).map(kind => {
        const next = nextUpgrade(npc, kind);
        const label = `${t(`castleSenior.up.${kind}` as TextKey)} ${upgradeLevel(npc, kind)}`;
        return <button type="button" key={kind} disabled={!next}
          title={next ? t('castleSenior.cost', { jewels: next.jewels, zen: zen(next.zen) }) : t('castleSenior.maxLevel')}
          onClick={() => next && upgradeDefense(npc, kind, next.level)}>{next ? `${label} → ${next.level}` : `${label} (max)`}</button>;
      })}
    </div>
  </li>;
});

type SeniorTab = 'policy' | 'castle';

export const CastleSeniorWindow = observer(() => {
  const w = castleSenior();
  const [amount, setAmount] = useState('');
  const [tab, setTab] = useState<SeniorTab>('policy');
  if (!w.open) return null;
  const { taxes } = w;

  const refresh = <button type="button" title={t('castleSenior.refreshHelp')} onClick={refreshCastleSenior}>{t('castleSiege.refresh')}</button>;

  return <NpcPanel id="castle-senior" width={420} height={560} title={t('castleSenior.title')} onClose={() => closeCastleSenior()}>
    <div className="castle-senior-tabs" role="tablist">
      {(['policy', 'castle'] as const).map(id => <button type="button" role="tab" key={id} aria-selected={tab === id}
        className={tab === id ? 'is-active' : undefined} onClick={() => setTab(id)}>{t(`castleSenior.tab.${id}` as TextKey)}</button>)}
    </div>
    <p className="castle-senior-note">{t('castleSenior.ownerOnly')}</p>

    {tab === 'policy' ? <>
      <h3>{t('castleSenior.taxes')}</h3>
      <TaxRow kind="chaos" current={taxes?.chaos ?? null} />
      <TaxRow kind="store" current={taxes?.store ?? null} />
      <TaxRow kind="hunt" current={taxes?.huntFee ?? null} />

      <h3>{t('castleSenior.treasury')}</h3>
      <div className="castle-senior-row">
        <span>{taxes ? `${zen(taxes.treasury)} zen` : '-'}</span>
        <input type="number" min={1} value={amount} placeholder={t('castleSenior.amount')} onChange={e => setAmount(e.target.value)} />
        <button type="button" disabled={!(Number(amount) > 0)} onClick={() => { withdrawTribute(Number(amount)); setAmount(''); }}>
          {t('castleSenior.withdraw')}
        </button>
      </div>

      <h3>{t('castleSenior.landOfTrials')}</h3>
      <p>{w.huntPublic === null ? t('castleSenior.huntHelp') : t(w.huntPublic ? 'castleSenior.huntIsOpen' : 'castleSenior.huntIsClosed')}</p>
      <div className="castle-siege-actions">
        <button type="button" className={w.huntPublic === false ? 'is-active' : undefined} aria-pressed={w.huntPublic === false}
          onClick={() => setLandOfTrialsPublic(false)}>{t('castleSenior.huntGuild')}</button>
        <button type="button" className={w.huntPublic === true ? 'is-active' : undefined} aria-pressed={w.huntPublic === true}
          onClick={() => setLandOfTrialsPublic(true)}>{t('castleSenior.huntAll')}</button>
      </div>

      <div className="castle-siege-actions">
        <button type="button" onClick={() => { closeCastleSenior(false); Economy.openMix(); }}>{t('castleSenior.lordsMix')}</button>
        {refresh}
      </div>
      <p className="castle-senior-note"><strong>{t('castleSiege.refresh')}:</strong> {t('castleSenior.refreshHelp')}</p>
    </> : <>
      <h3>{t('castleSenior.gates')}</h3>
      {w.gates.length === 0 ? <p>{t('castleSenior.noDefense')}</p>
        : <ul className="castle-senior-defense">{w.gates.map(npc => <DefenseRow key={npc.index} npc={npc} />)}</ul>}
      <h3>{t('castleSenior.statues')}</h3>
      {w.statues.length === 0 ? <p>{t('castleSenior.noDefense')}</p>
        : <ul className="castle-senior-defense">{w.statues.map(npc => <DefenseRow key={npc.index} npc={npc} />)}</ul>}
      <div className="castle-siege-actions">{refresh}</div>
    </>}
  </NpcPanel>;
});

export const LandOfTrialsGuardWindow = observer(() => {
  const guard = landOfTrialsGuard();
  if (!guard) return null;

  let line: string;
  let canEnter = true;
  if (guard.access === 'failed') {
    line = t('castleSenior.guard.noOwner');
    canEnter = false;
  } else if (guard.access === 'alliance') {
    line = t('castleSenior.guard.free');
  } else if (!guard.open && guard.access === 'guest') {
    line = t('castleSenior.guard.closed');
    canEnter = false;
  } else {
    line = t('castleSenior.guard.fee', { fee: zen(guard.fee) });
  }

  return <NpcPanel id="land-of-trials-guard" width={320} height={260} title={t('castleSenior.landOfTrials')} onClose={() => closeLandOfTrialsGuard()}>
    <p>{t(guard.open ? 'castleSenior.huntIsOpen' : 'castleSenior.huntIsClosed')}</p>
    <p>{line}</p>
    <button type="button" disabled={!canEnter} onClick={enterLandOfTrials}>{t('castleSenior.enter')}</button>
  </NpcPanel>;
});
