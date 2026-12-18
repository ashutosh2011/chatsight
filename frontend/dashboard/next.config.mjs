/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { isServer }) => {
    // transformers.js lists node-only optional deps; the browser bundle must not try to include them
    config.resolve.alias = {
      ...config.resolve.alias,
      "sharp$": false,
      "onnxruntime-node$": false,
    };
    if (isServer) {
      // these only ever run inside browser workers; keep them out of the server bundle entirely
      config.resolve.alias["@huggingface/transformers"] = false;
      config.resolve.alias["@mlc-ai/web-llm"] = false;
    } else {
      config.resolve.fallback = { ...config.resolve.fallback, fs: false, path: false, url: false, crypto: false };
    }
    // onnxruntime-web references its own bundle and wasm via new URL(..., import.meta.url). Webpack would copy
    // those into static/media and then fail to minify them; transformers.js loads the ORT wasm runtime from
    // its CDN (env.backends.onnx.wasm.wasmPaths) instead, so leave those URLs alone.
    config.module.rules.push({
      test: /[\\/]node_modules[\\/]onnxruntime-web[\\/]dist[\\/].*\.m?js$/,
      parser: { url: false },
    });
    // onnxruntime-web and web-llm ESM builds use top-level await / wasm
    config.experiments = { ...config.experiments, asyncWebAssembly: true, topLevelAwait: true, layers: true };
    return config;
  },
};

export default nextConfig;
