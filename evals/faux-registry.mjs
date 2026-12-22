import { createFauxCore } from "@earendil-works/pi-ai";

// Offline session preflight and scripted streaming share the same model list.
export function fauxRegistry() {
  const registry = createFauxCore({});
  registry.getAvailable = () => [registry.getModel()];
  registry.hasConfiguredAuth = model => registry.getAvailable().some(item => item.provider === model.provider && item.id === model.id);
  registry.getAvailableOfType = async (_, provider) => registry.getAvailable().filter(item => item.provider === provider);
  registry.isUsingOAuth = () => false;
  return registry;
}
