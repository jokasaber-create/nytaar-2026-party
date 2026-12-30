import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
  accountId: "30efe2a10b581a884f6693099eaf36d6",
  worker: {
    name: "nytaar-2026-party",
    entrypoint: "./worker/dist/worker.mjs",
    compatibilityDate: "2026-12-30",
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    env: {
      PARTY_ROOM: bindings.durableObject({
        worker: "nytaar-2026-party",
        exportName: "PartyRoom",
      }),
    },
    exports: {
      PartyRoom: exports.durableObject({
        storage: "sqlite",
      }),
    },
  },
});
