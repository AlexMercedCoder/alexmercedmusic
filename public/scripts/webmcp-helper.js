// Shared helper for page-level WebMCP tool registration on interactive music tool pages.
const WAIT_MS = 10000;
const POLL_MS = 250;

const getModelContext = () => {
  if (typeof document !== 'undefined' && document.modelContext && typeof document.modelContext.registerTool === 'function') {
    return document.modelContext;
  }
  if (typeof navigator !== 'undefined' && navigator.modelContext && typeof navigator.modelContext.registerTool === 'function') {
    return navigator.modelContext;
  }
  return null;
};

export const registerPageWebMcpTools = (tools, { onCleanup } = {}) => {
  let controller;
  let timer;
  let cleanedUp = false;

  const register = async (context) => {
    if (cleanedUp) return;
    controller?.abort();
    controller = new AbortController();
    const options = { signal: controller.signal };
    const results = await Promise.allSettled(tools.map((tool) => context.registerTool({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: tool.annotations ?? {
        readOnlyHint: false,
        consequentialHint: false,
        untrustedContentHint: false,
      },
      execute: async (input, clientContext = {}) => {
        try {
          const output = await tool.execute(input ?? {}, clientContext.signal);
          return typeof output === 'string' ? output : JSON.stringify(output, null, 2);
        } catch (error) {
          return JSON.stringify({ error: error instanceof Error ? error.message : String(error) }, null, 2);
        }
      },
    }, options)));
    const failed = results.filter((item) => item.status === 'rejected');
    if (failed.length) console.warn(`WebMCP page tools: ${failed.length} of ${tools.length} failed to register.`, failed);
  };

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (timer) clearInterval(timer);
    controller?.abort();
    onCleanup?.();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', cleanup, { once: true });
    document.addEventListener('astro:before-swap', cleanup, { once: true });
  }

  const context = getModelContext();
  if (context) {
    void register(context);
  } else if (typeof window !== 'undefined') {
    const started = Date.now();
    timer = window.setInterval(() => {
      const delayed = getModelContext();
      if (delayed) {
        window.clearInterval(timer);
        timer = undefined;
        void register(delayed);
      } else if (Date.now() - started > WAIT_MS) {
        window.clearInterval(timer);
        timer = undefined;
      }
    }, POLL_MS);
  }

  return cleanup;
};
