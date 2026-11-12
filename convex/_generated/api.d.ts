/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as cohost from "../cohost.js";
import type * as cohostPrompt from "../cohostPrompt.js";
import type * as cohostQuota from "../cohostQuota.js";
import type * as docs from "../docs.js";
import type * as homeHouse from "../homeHouse.js";
import type * as parties from "../parties.js";
import type * as planReader from "../planReader.js";
import type * as planReaderPrompt from "../planReaderPrompt.js";
import type * as planReaderProxy from "../planReaderProxy.js";
import type * as planReaderQuota from "../planReaderQuota.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  cohost: typeof cohost;
  cohostPrompt: typeof cohostPrompt;
  cohostQuota: typeof cohostQuota;
  docs: typeof docs;
  homeHouse: typeof homeHouse;
  parties: typeof parties;
  planReader: typeof planReader;
  planReaderPrompt: typeof planReaderPrompt;
  planReaderProxy: typeof planReaderProxy;
  planReaderQuota: typeof planReaderQuota;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
