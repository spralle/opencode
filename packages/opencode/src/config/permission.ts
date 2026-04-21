export * as ConfigPermission from "./permission"
import { Schema, SchemaGetter } from "effect"
import { zod } from "@/util/effect-zod"
import { withStatics } from "@/util/schema"

export const Action = Schema.Literals(["ask", "allow", "deny"])
  .annotate({ identifier: "PermissionActionConfig" })
  .pipe(withStatics((s) => ({ zod: zod(s) })))
export type Action = Schema.Schema.Type<typeof Action>

export const Object = Schema.Record(Schema.String, Action)
  .annotate({ identifier: "PermissionObjectConfig" })
  .pipe(withStatics((s) => ({ zod: zod(s) })))
export type Object = Schema.Schema.Type<typeof Object>

export const Rule = Schema.Union([Action, Object])
  .annotate({ identifier: "PermissionRuleConfig" })
  .pipe(withStatics((s) => ({ zod: zod(s) })))
export type Rule = Schema.Schema.Type<typeof Rule>

// Input the user writes in config: either a single Action (shorthand for "*")
// or a record of per-target rules. Using Schema.Record preserves insertion
// order naturally on decode (unlike Schema.Struct which canonicalises keys),
// so rule precedence — which relies on `findLast` in evaluate.ts — stays intact.
const InputSchema = Schema.Union([Action, Schema.Record(Schema.String, Rule)])

// Output form: every config path normalises to a rule map. Passing a bare
// Action is sugar for `{ "*": action }`.
const OutputSchema = Schema.Record(Schema.String, Rule)

// Normalise either input form into the canonical rule map. The object branch
// passes through untouched — `Schema.Record` already preserves insertion order
// and produces a fresh object.
const normalizeInput = (input: Schema.Schema.Type<typeof InputSchema>): Record<string, Rule> =>
  typeof input === "string" ? { "*": input } : input

export const Info = InputSchema.pipe(
  Schema.decodeTo(OutputSchema, {
    decode: SchemaGetter.transform(normalizeInput),
    // Round-trip back to the object form. Not perfectly invertible (we lose
    // whether the user originally typed an Action shorthand), but the object
    // form is always a valid representation of the same rules.
    encode: SchemaGetter.passthrough({ strict: false }),
  }),
)
  .annotate({ identifier: "PermissionConfig" })
  .pipe(
    // Walker already emits the decodeTo transform into the derived zod (see
    // `encoded()` in effect-zod.ts), so just expose that directly.
    withStatics((s) => ({ zod: zod(s) })),
  )
export type Info = Record<string, Rule>
