# Genesis

Genesis is a modular runtime for building agentic systems. It is intentionally minimal and framework-agnostic, and it's designed to work with existing AI tools rather than replace them. Every capability is a plugin, and every workflow can be combined with others, so you can build anything from a small coding assistant to a business automation system.

The current version is **1.11**.

## Start here

| | |
|---|---|
| [Runtime guide](genesis-runtime/README.md) | How Genesis works, its profiles and its command line |
| [Plugin library](https://github.com/Genesis-Runtime/genesis-plugins) | 51 ready-made plugins, sorted by category |
| [Standard hooks](genesis-runtime/docs/hooks.md) | The events plugins can respond to |
| [Version notes](genesis-runtime/docs) | What changed in each plugin API version |
| [Agents](#agents-built-on-genesis) | Complete agents you can run or learn from |

## Agents built on Genesis

| Agent | What it is |
|---|---|
| [Nova](https://github.com/doctarock/local-ai-home-assistant) | A self-hosted assistant with a control panel, task queue, voice and avatar. The reference application for Genesis |
| [Echo](https://github.com/doctarock/echo-genesis) | A household chat assistant with tools and a separate memory for each signed-in person |
| [Patch](https://github.com/doctarock/patch-genesis) | An operations agent for a self-hosted Docker server |
| [Speck](https://github.com/doctarock/Speck) | A cognitive runtime for small local models |
| [LexVox](https://github.com/doctarock/LexVox) | An Australian political advocacy and accountability agent, built on Speck |
| [Speck OS](https://github.com/doctarock/speck-os) | A Linux appliance whose whole interface is Speck. Pre-release |

Each has its own setup guide.

## Quick start

You need Node.js 20 or newer.

```bash
git clone https://github.com/Genesis-Runtime/genesis-runtime.git
git clone https://github.com/Genesis-Runtime/genesis-plugins.git
cd genesis-runtime/genesis-runtime
npm install
node bin/genesis.js create minimal --catalog ../../genesis-plugins
npm start
```

If the `create` step lists npm packages a plugin needs, install them with `npm install <name>` before starting.

Then open <http://127.0.0.1:3300>. The `minimal` profile only adds secrets and a model provider. Run `node bin/genesis.js list` to see the others.

## Upgrading from 1.8

Version 1.11 no longer reads the `GENESIS_PLUGIN_DIR` setting. If you use it, copy those plugins into your application before upgrading. See the [1.11 notes](genesis-runtime/docs/plugin-api-1.11.md).

## Security

Plugins run with your application's full permissions, so only install ones you trust. Don't expose Genesis directly to the internet.

## Licence

[GNU GPL v3](LICENSE)
