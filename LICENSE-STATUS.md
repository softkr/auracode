# License status

The default license for first-party code is [MIT](LICENSE), including the root workspace and first-party package manifests. The root `LICENSE` carries the **Aura Code** copyright line, which covers this project's own changes. Aura Code is based on MiniMax Code; its original copyright notice and MIT license text, which the MIT license requires every copy to include, are in [Third-party notices](THIRD_PARTY_NOTICES.md#minimax-code-license). Distributions must include that file together with `LICENSE`. Existing third-party and file-level declarations take precedence for those materials; this change does not relicense upstream code, dependencies or assets.

## Third-party exceptions

- `third_party/sandbox-runtime` remains **Apache-2.0**, including its retained upstream copyright and modification notices. Its `LICENSE` must accompany distributions containing that component; retain any applicable upstream notices.
- `packages/local-runtime/assets/skills/xlsx/scripts/office` remains **Apache-2.0** (Anthropic), except its first-party `pack.py` and `unpack.py`. See [Third-party notices](THIRD_PARTY_NOTICES.md).
- Pi, derived terminal code, the model catalog and bundled assets retain their original declarations. See [Third-party notices](THIRD_PARTY_NOTICES.md) and the relevant file/package notices.
- `release/dependency-licenses.json` records dependencies' declared licenses without changing their terms. Binary or installer distributions must retain applicable license texts and notices, including those for bundled native dependencies.

The root MIT license is not a statement that every file or bundled component is MIT-licensed.

## Publication scope

`release/public-source.json` lists the files of this source distribution, under their existing licenses. npm packages, installers, paid services, and third-party accounts are separate from it.

## Checks

The source gate pins the reviewed MIT license hash so a vendor-specific license cannot silently replace the root license.
