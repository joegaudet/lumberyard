// The contract of the app (app/generated, from Millwork codegen), registered once. Import the
// enums from kb/lib/enums: it adds the labels and the CSS classes to the generated classes.
import { registerContract } from 'kb/generated/register'
import './enums.ts'

/** The store `schemas` and `transformations`, after the codecs and the value classes are registered. */
export const contract = registerContract()
