"""Affiches du jeu (docs/59 § 7 ter): PNG déposés dans src/content/images → WebP optimisés.

Usage : python3 tools/optimize-posters.py <png>...   (Pillow avec libwebp, outil d'auteur, hors du jeu)
Chaque image : 512 px au plus sur son grand côté (Lanczos), alpha retiré s'il est partout opaque,
WebP qualité 85, effort 6 ; le fichier `poster-<nom>.webp` et sa ligne de posters.json sont écrits.
Mesuré sur les 60 affiches du 2026-12-08 : 20,3 Mio de PNG → 2,2 Mio de WebP, sans écart visible.
Sa petite copie (`small/`, 244 px au plus, qualité 80) est celle des murs ; `--petites` refait les 60.
Le jeu demande cette copie en AVIF (`small-avif/`, qualité 55, 46 % de moins : Pillow avec libavif) et ne
prend le WebP que si le navigateur ne lit pas l'AVIF.
Un doublon exact (même octets) n'est écrit qu'une fois. Les PNG d'origine restent dans l'historique git.
"""
import hashlib, json, os, re, sys, unicodedata
from PIL import Image

FOLDER = os.path.join(os.path.dirname(__file__), '..', 'src', 'content', 'images')
MANIFEST = os.path.join(FOLDER, 'posters.json')

def slug(text):
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-')

SMALL = 244  # POSTER_SMALL (poster-library.ts), une case de l'atlas (surfaces/decal.ts)

def small(file):
    image = Image.open(os.path.join(FOLDER, file))
    image.load()
    ratio = SMALL / max(image.size)
    image = image.resize(tuple(int(side * ratio + 0.5) for side in image.size), Image.LANCZOS)
    os.makedirs(os.path.join(FOLDER, 'small'), exist_ok=True)
    image.save(os.path.join(FOLDER, 'small', file), 'WEBP', quality=80, method=6)
    os.makedirs(os.path.join(FOLDER, 'small-avif'), exist_ok=True)
    image.save(os.path.join(FOLDER, 'small-avif', file.replace('.webp', '.avif')), 'AVIF', quality=55, speed=2)

def main(paths):
    library = json.load(open(MANIFEST, encoding='utf-8')) if os.path.exists(MANIFEST) else {'version': 1, 'posters': []}
    known = {poster['id'] for poster in library['posters']}
    seen = {}
    for path in paths:
        data = open(path, 'rb').read()
        digest = hashlib.sha256(data).hexdigest()
        name = os.path.splitext(os.path.basename(path))[0]
        if digest in seen:
            print(f'doublon : {name} = {seen[digest]}')
            continue
        seen[digest] = name
        image = Image.open(path)
        image.load()
        if max(image.size) > 512:
            ratio = 512 / max(image.size)
            image = image.resize((round(image.size[0] * ratio), round(image.size[1] * ratio)), Image.LANCZOS)
        if image.mode == 'RGBA' and image.getchannel('A').getextrema()[0] == 255:
            image = image.convert('RGB')
        title = re.sub(r'^poster (agir )?', '', name)
        base = slug(re.sub(r'^poster ', '', name))
        file = f'poster-{base}.webp'
        image.save(os.path.join(FOLDER, file), 'WEBP', quality=85, method=6)
        small(file)
        poster = {'id': f'img-poster-{base}', 'label': f"Affiche{' AGI-R' if ' agir ' in f' {name} ' else ''} « {title} »", 'file': file, 'width': image.size[0], 'height': image.size[1]}
        if poster['id'] in known:
            library['posters'] = [poster if item['id'] == poster['id'] else item for item in library['posters']]
        else:
            library['posters'].append(poster)
        print(f'{name} : {len(data) // 1024} Kio → {os.path.getsize(os.path.join(FOLDER, file)) // 1024} Kio ({image.size[0]}×{image.size[1]})')
    lines = ',\n'.join('    ' + json.dumps(poster, ensure_ascii=False) for poster in library['posters'])
    open(MANIFEST, 'w', encoding='utf-8').write('{\n  "version": 1,\n  "posters": [\n' + lines + '\n  ]\n}\n')

if __name__ == '__main__':
    if sys.argv[1:] == ['--petites']:
        for poster in json.load(open(MANIFEST, encoding='utf-8'))['posters']:
            small(poster['file'])
    else:
        main(sys.argv[1:])
