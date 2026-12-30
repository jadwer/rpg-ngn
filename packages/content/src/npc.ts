import { z } from 'zod'
import { EntityRef, KebabId } from './common.js'

/**
 * NPC (01, contenido canonico). Nada aqui es secreto: el repo es publico.
 * Lo que un NPC sabe y no debe decir vive en las notas del GM o en la capa
 * `gm` del estado de campaña.
 */
export const Npc = z.strictObject({
  id: KebabId,
  name: z.string().min(1),
  /** Lo que un recien llegado percibe de este NPC. */
  description: z.string().min(1),
  /** Retrato relativo al pack; requerido por la vista de dialogo (09). */
  portrait: z.string().min(1).nullable().default(null),
  location: KebabId.optional(),
  goals: z.array(z.string().min(1)).default([]),
  /**
   * Enemigo con vida (combate por elementos, Las Siete Coronas): sus puntos de
   * vida y, si tiene, su elemento propio (solo para narrarlo). Con
   * `hpPerPlayer` la vida es esa por cada personaje de la sesion, y con
   * `hpSolo` se fija aparte la de quien juega solo; `hp` queda para el
   * enemigo que no escala.
   */
  combat: z.strictObject({ hp: z.number().int().positive(), hpPerPlayer: z.number().int().positive().optional(), hpSolo: z.number().int().positive().optional(), element: z.enum(['fuego', 'agua', 'hielo', 'rayo', 'viento', 'roca', 'flora']).optional() }).optional(),
  /** Hechos que este NPC puede compartir, como refs `fact:*`. */
  knows: z.array(EntityRef).default([]),
  relationships: z
    .array(
      z.strictObject({
        with: EntityRef,
        kind: z.string().min(1),
      }),
    )
    .default([]),
})

export type Npc = z.infer<typeof Npc>

/** La vida con la que empieza un enemigo segun cuantos personajes juegan la sesion. */
export function combatHp(combat: { hp: number; hpPerPlayer?: number | undefined; hpSolo?: number | undefined }, players: number): number {
  if (players <= 1 && combat.hpSolo !== undefined) return combat.hpSolo
  return combat.hpPerPlayer !== undefined ? combat.hpPerPlayer * Math.max(1, players) : combat.hp
}
