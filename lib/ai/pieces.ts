// 回答是一份 {"say": "...", "ink": [...]}。边收边拆：say 一写完就能开口念，ink 每写完一项就能开始画。

export type Piece = { say: string } | { ink: unknown };

export class Pieces {
  private text = '';
  private i = 0;
  private depth = 0;
  private start = -1; // 当前字符串的起点
  private item = -1; // ink 里当前这一项的起点
  private escaped = false;
  private key = '';
  private value = false; // 冒号后面

  push(more: string): Piece[] {
    this.text += more;
    const out: Piece[] = [];
    for (; this.i < this.text.length; this.i++) {
      const c = this.text[this.i];
      if (this.start >= 0) {
        if (this.escaped) this.escaped = false;
        else if (c === '\\') this.escaped = true;
        else if (c === '"') {
          const s: string = JSON.parse(this.text.slice(this.start, this.i + 1));
          this.start = -1;
          if (this.depth !== 1) continue;
          if (!this.value) this.key = s;
          else if (this.key === 'say') out.push({ say: s });
        }
        continue;
      }
      if (c === '"') this.start = this.i;
      else if (c === ':') this.value = true;
      else if (c === ',' && this.depth === 1) this.value = false;
      else if (c === '{' || c === '[') {
        if (++this.depth === 3 && this.key === 'ink') this.item = this.i;
      } else if (c === '}' || c === ']') {
        if (this.depth-- === 3 && this.item >= 0) {
          out.push({ ink: JSON.parse(this.text.slice(this.item, this.i + 1)) });
          this.item = -1;
        }
      }
    }
    return out;
  }
}
