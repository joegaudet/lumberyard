// The WarpDrive store. Its schemas, codecs and value classes come from Millwork codegen
// (app/generated, from ../contract/openapi.json). Dovetail's `storeSink` pushes the records of
// the store feed into it, and the app reads them with `peekAll` and `peekRecord`.
import { useRecommendedStore } from '@warp-drive/core'
import { JSONAPICache } from '@warp-drive/json-api'
import { contract } from 'kb/lib/contract'

const Store = useRecommendedStore({
  cache: JSONAPICache,
  schemas: contract.schemas,
  transformations: contract.transformations,
})

export default Store

declare module '@ember/service' {
  interface Registry {
    store: InstanceType<typeof Store>
  }
}
