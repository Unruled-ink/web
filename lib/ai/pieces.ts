// 回答是一份 {"steps": [{"say": "...", "place": {...}, "ink": [...]}]}。边收边拆：
// say 一写完就能开口念，place 一到画面就能先挪过去，ink 每写完一项就能开始画。每个 say 开始新的一步。

export type Piece = { say: string } | { place: unknown } | { ink: unknown };

/** 这些层数上的东西一写完就交出去：根 1、steps 2、一步 3、place 和 ink 4、ink 里的一项 5 */
const STEP = 3;

export class Pieces {
  private text = '';
  private i = 0;
  private depth = 0;
  private start = -1; // 当前字符串的起点
  private item = -1; // 正在收的 place 或 ink 里那一项的起点
  private escaped = false;
  private key = ''; // 这一步里正在写的字段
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
          const s: string = this.depth === STEP ? JSON.parse(this.text.slice(this.start, this.i + 1)) : '';
          this.start = -1;
          if (this.depth !== STEP) continue;
          if (!this.value) this.key = s;
          else if (this.key === 'say') out.push({ say: s });
        }
        continue;
      }
      if (c === '"') this.start = this.i;
      else if (this.depth === STEP && (c === ':' || c === ',')) this.value = c === ':';
      else if (c === '{' || c === '[') {
        this.depth++;
        if (this.depth === STEP) this.value = false;
        if (this.depth === this.whole) this.item = this.i;
      } else if (c === '}' || c === ']') {
        if (this.depth === this.whole && this.item >= 0) {
          const v: unknown = JSON.parse(this.text.slice(this.item, this.i + 1));
          out.push(this.key === 'place' ? { place: v } : { ink: v });
          this.item = -1;
        }
        this.depth--;
      }
    }
    return out;
  }

  private get whole() {
    return this.key === 'place' ? STEP + 1 : this.key === 'ink' ? STEP + 2 : -1;
  }
}
