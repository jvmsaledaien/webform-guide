import re, difflib
PERSONAL_DEFAULT = {"SHOP":"Metro Mart","I1":"Rice (1 kg)","P1":"58","I2":"Cooking oil (1 L)","P2":"95","I3":"Sugar (1 kg)","P3":"72"}

def render(n, tpl=None):
    tpl = tpl or open('/home/claude/netlify_site/guide_src/project.tpl', encoding='utf-8').read()
    lo, hi = 0, 99
    out = []
    for line in tpl.split("\n"):
        m = re.match(r"@@ (end|(\d+)(?:-(\d+))?)\s*$", line)
        if m:
            if m.group(1) == "end": lo, hi = 0, 99
            else:
                lo = int(m.group(2)); hi = int(m.group(3) or m.group(2))
            continue
        if lo <= n <= hi: out.append(line)
    return "\n".join(out).rstrip("\n") + "\n"

STEPS = {n: render(n) for n in range(1, 9)}

def diff_block(n):
    """lines added/removed going from step n-1 to n (n>=2)"""
    a = STEPS[n-1].split("\n"); b = STEPS[n].split("\n")
    out = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        for l in a[i1:i2]:
            if l.strip(): out.append(("-", l))
        for l in b[j1:j2]:
            if l.strip(): out.append(("+", l))
    return out

def personalize(code, p=PERSONAL_DEFAULT):
    import html
    for k, v in p.items():
        code = code.replace("%%"+k+"%%", html.escape(v, quote=True))
    return code

if __name__ == "__main__":
    for n in range(1, 9):
        print(n, len(STEPS[n].split("\n")), "lines;", "diff:", len(diff_block(n)) if n > 1 else "-")
    print(STEPS[8])
