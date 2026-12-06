// The Standard Schema validators of the forms (Formwright `@validator`).
//
// The note form uses the validator that Millwork codegen made from the contract
// (`validators.Document`: the title is 1 to 200 characters, the kind and the status are values of
// their enums). The comment rule "1 to 10000 characters" has a minimum that the contract cannot
// say for the attribute (a deleted comment has an empty body), so the composer has its own.
import type { StandardSchemaV1 } from '@standard-schema/spec'
import { validators } from 'kb/generated/validators'

/** The longest comment (CONTRACT.md, "comment"). */
export const MAX_COMMENT = 10000

type Issue = StandardSchemaV1.Issue
type Check<T> = (value: T) => Issue[]

/** A Standard Schema from a check of an object. */
function schema<T extends object>(check: Check<T>): StandardSchemaV1<T> {
  return {
    '~standard': {
      version: 1,
      vendor: 'kb',
      validate(value: unknown) {
        const issues = check(value as T)
        return issues.length ? { issues } : { value: value as T }
      },
    },
  }
}

const text = (value: unknown) => (typeof value === 'string' ? value : '')

/** The comment composer and the edit form: `{ body }`, 1 to 10000 characters. */
export const commentValidator = schema<{ body: string }>(model => {
  const body = text(model.body).trim()
  if (!body) return [{ message: 'Write a comment.', path: ['body'] }]
  if (body.length > MAX_COMMENT)
    return [{ message: `A comment has at most ${MAX_COMMENT} characters.`, path: ['body'] }]
  return []
})

/** The dev sign-in: a GitHub login. */
export const loginValidator = schema<{ login: string }>(model =>
  /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(text(model.login).trim())
    ? []
    : [{ message: 'Give a GitHub login.', path: ['login'] }],
)

/** The note form: the generated validator of `document`. */
export const noteValidator = validators.Document
