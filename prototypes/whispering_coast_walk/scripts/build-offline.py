"""Generate a self-contained rule-mode game, including the optional WebGL renderer."""
from pathlib import Path
from base64 import b64encode
import json
import posixpath
import re
import argparse

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path, nargs='?')
parser.add_argument('--atlas', action='store_true', help='Build the standalone 3D location gallery')
args = parser.parse_args()
output = args.output or Path('Harbor-Atlas.html' if args.atlas else 'Windmill-Harbor.html')
types = {'.json':'application/json', '.glb':'model/gltf-binary', '.webp':'image/webp',
         '.png':'image/png', '.jpg':'image/jpeg', '.ogg':'audio/ogg'}
assets = {}
asset_dir = root / ('assets/3d' if args.atlas else 'assets')
for path in sorted(asset_dir.rglob('*')):
    if path.is_file() and path.suffix in types and 'concept' not in path.parts:
        assets[path.relative_to(root).as_posix()] = [types[path.suffix], b64encode(path.read_bytes()).decode('ascii')]

# Import maps resolve cycles and dynamic imports without a bundler or a local server.
modules = {}
for path in sorted((root / 'src').rglob('*.js')):
    file = path.relative_to(root).as_posix()
    code = path.read_text(encoding='utf-8')
    def module(match):
        target = posixpath.normpath(posixpath.join(posixpath.dirname(file), match[2]))
        assert (root / target).is_file(), target
        return match[1] + 'harbor/' + target + match[1]
    code = re.sub(r"""(['"])(\.{1,2}/[a-zA-Z0-9_./-]+\.js)\1""", module, code)
    if file == 'src/game/resident-agents.js':
        code = code.replace("new URL('../../api/agents/', import.meta.url)", "null")
        code = code.replace('export async function startTownAgents() {','export async function startTownAgents() { return;')
    if file == 'src/game/town-panel.js':
        code = code.replace('icon.src = ITEM_ICON_PATHS[id];','icon.src = harborAsset(ITEM_ICON_PATHS[id]);')
        code = re.sub(r'portrait.src = ([^;]+);', r'portrait.src = harborAsset(\1);', code)
    if file == 'src/engine/assetLoader.js':
        code = code.replace('img.src = def.path;', 'img.src = harborAsset(def.path);')
    if file in ['src/open/library.js','src/open/nature.js']:
        code = re.sub(r"const directory = new URL\('../../(assets/[^']+)', import.meta.url\);",r"const directory = '\1';",code)
        code = code.replace("new URL('catalog.json', directory)", "harborAsset(directory + 'catalog.json')")
        code = re.sub(r'new URL\(([^\n]+?), directory\).href', r'harborAsset(directory + \1)', code)
        assert 'import.meta.url' not in code
    modules['harbor/' + file] = code

def js(data):
    return json.dumps(data,ensure_ascii=False,separators=(',', ':')).replace('<',r'\u003c')

if args.atlas:
    html = (root / 'docs/visual-review/harbor.html').read_text(encoding='utf-8')
    target = '<script type="importmap">{"imports":{"harbor/src/":"../../src/"}}</script>'
else:
    target = '<script type="module" src="./src/main.js"></script>'
    html = (root / 'index.html').read_text(encoding='utf-8')
    html = html.replace('<link rel="stylesheet" href="./css/style.css" />',
        '<style>' + (root / 'css/style.css').read_text(encoding='utf-8') + '#roomGallery{display:none!important}</style>')
    html = html.replace('src="./assets/maps/windmill-harbor.webp"', 'data-harbor-map')
    html = html.replace('href="docs/visual-review/rooms.html"', 'hidden')
licenses = [root / 'src/open/vendor/THREE-LICENSE.txt', *sorted((root/'assets/3d').rglob('*.txt')), root/'assets/3d/README.md']
script = """<script type="application/json" id="licenses">""" + js({f.name:f.read_text(encoding='utf-8') for f in licenses}) + """</script>
<script>
(() => {
  const files = """ + js(assets) + """;
  const urls = new Map();
  window.harborAsset = raw => {
    const key = raw.startsWith('./') ? raw.slice(2) : raw;
    if (!files[key]) throw Error('Missing asset: ' + key);
    if (!urls.has(key)) {
      const [type, data] = files[key];
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      urls.set(key,URL.createObjectURL(new Blob([bytes],{type})));
      files[key][1] = '';
    }
    return urls.get(key);
  };
  const cover = document.querySelector('[data-harbor-map]');
  if (cover) cover.src = harborAsset('assets/maps/windmill-harbor.webp');
  const imports = {};
  for (const [key,code] of Object.entries(""" + js(modules) + """)) {
    imports[key] = URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  }
  const map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({imports});
  document.head.append(map);
"""
if not args.atlas:
    script += """  import('harbor/src/main.js').catch(err => {
    document.querySelector('#loadingStatus').textContent = '请用新版 Chrome 或 Edge 打开 · ' + err.message;
  });
"""
script += """})();
</script>"""
assert html.count(target) == 1, 'Missing or duplicate entry point'
html = html.replace(target, script)
output.write_text(html,encoding='utf-8')
print(output, len(modules), 'modules,', len(assets), 'assets,', output.stat().st_size, 'bytes')
