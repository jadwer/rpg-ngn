import { t } from '@rpg-ngn/i18n'
import { abilityUsage, humanizeId, type SheetView } from '@rpg-ngn/ui-logic'
import { veilNote } from '../lib/sheets'
import { Portrait } from './Portrait'

/** Ficha completa a partir del modelo de vista de ui-logic, ya velado; mismo acabado que apps/sheets. */
export function Sheet({ sheet, portraitUri }: { sheet: SheetView; portraitUri?: string | null | undefined }) {
  return (
    <article className="sheet">
      <div className="hero-row">
        <Portrait path={sheet.portrait} uri={portraitUri} name={sheet.name} />
        <div>
          <h2>{sheet.name}</h2>
          <p className="sub">
            {sheet.race} &middot; {sheet.class} &middot; {sheet.age}
          </p>
        </div>
      </div>

      {sheet.quote ? <p className="quote">&ldquo;{sheet.quote}&rdquo;</p> : null}
      {sheet.veiled ? <p className="veil">{veilNote()}</p> : null}

      <div className="vitals">
        <Vital value={`${sheet.hp.current}/${sheet.hp.max}`} label={t('sheetUi.vida')} />
        <Vital value={sheet.ac === null ? '?' : String(sheet.ac)} label={t('sheetUi.armadura')} />
        <Vital value={sheet.fortune ? String(sheet.fortune.result) : '?'} label={sheet.fortune ? sheet.fortune.tier : t('play.fortune')} />
      </div>

      <div className="stats">
        {sheet.stats.map((stat) => (
          <div key={stat.key} className="stat">
            <div className="l">{stat.label}</div>
            <div className="v">{stat.value}</div>
            <div className="m">{stat.modifier}</div>
          </div>
        ))}
      </div>

      {sheet.conditions.length > 0 ? (
        <>
          <div className="label">{t('sheetUi.estado')}</div>
          <div className="chips">
            {sheet.conditions.map((c) => (
              <span key={c} className="accent">
                {c}
              </span>
            ))}
          </div>
        </>
      ) : null}

      <div className="label">{t('sheetUi.conQuePeleas')}</div>
      <div className="kit">
        {sheet.attacks.map((attack) => (
          <div key={attack.id} className="item">
            <div className="top">
              <span className="nm">{attack.name}</span>
              <span className="dmg">{attack.damage}</span>
              <span className="meta">
                {attack.damageType} &middot; {attack.range}
              </span>
            </div>
          </div>
        ))}
      </div>

      {sheet.abilities && sheet.abilities.length > 0 ? (
        <>
          <div className="label">{t('sheetUi.queSabesHacer')}</div>
          <div className="kit">
            {sheet.abilities.map((ability) => (
              <div key={ability.id} className="item">
                <div className="top">
                  <span className="nm">{ability.name}</span>
                  {ability.damage ? <span className="dmg">{ability.damage}</span> : null}
                  <span className="meta">{[ability.type, ability.damageType, ability.range, abilityUsage(ability, sheet.usesLeft[ability.id])].filter(Boolean).join(' · ')}</span>
                </div>
                <p className="eff">{ability.effect}</p>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <div className="label">{t('sheetUi.eresBuenoEn')}</div>
      <div className="chips">
        {sheet.skills.map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
      </div>

      <div className="label">{t('sheetUi.rolEnElGrupo')}</div>
      <p className="roles">{sheet.roles.join(' / ')}</p>

      {sheet.inventory.length > 0 || sheet.memoriesRecovered > 0 ? (
        <>
          <div className="label">{t('sheetUi.loQueLlevas')}</div>
          {sheet.inventory.map((item) => (
            <p key={item.id}>
              {humanizeId(item.id)}
              {item.note ? <span className="muted"> ({item.note})</span> : null}
            </p>
          ))}
          {sheet.memoriesRecovered > 0 ? <p>{t('sheetUi.recuerdos', { count: sheet.memoriesRecovered })}</p> : null}
        </>
      ) : null}

      {sheet.bio ? (
        <>
          <div className="label">{t('sheetUi.quienEres')}</div>
          <p>{sheet.bio}</p>
        </>
      ) : null}
      {sheet.goal ? (
        <>
          <div className="label">{t('sheetUi.tuObjetivo')}</div>
          <p>{sheet.goal}</p>
        </>
      ) : null}
    </article>
  )
}

function Vital({ value, label }: { value: string; label: string }) {
  return (
    <div className="vital">
      <div className="v">{value}</div>
      <div className="l">{label}</div>
    </div>
  )
}
