import { Icon } from './Glyphs';

const ITEMS: [string, string, string][] = [
  ['pen', 'Ink that keeps up', 'Press harder for a heavier line, tilt to shade. The line lands under the tip while you’re still moving.'],
  ['layers', 'Its ink, its layer', 'Everything Unruled draws stays separate from yours. Hide it in one tap and the board is all you again.'],
  ['mic', 'Off means off', 'Recording is a switch you flip yourself. With the mic off it’s a very good whiteboard, and you can type your questions.'],
  ['search', 'Search what you said', 'Look for “the thing about the hinge” and land on the sketch you were drawing at the time.'],
  ['out', 'Take it anywhere', 'Send a recap out as a PDF, an image or Markdown. The recording stays behind unless you add it.'],
  ['undo', 'Undo, all the way back', 'Every stroke, yours or not, can be undone. Dropped ideas are kept, so nothing you erase is really lost.'],
  ['later', 'No signal, no problem', 'Keep drawing and recording on a plane. Questions and recaps pick up when you’re back online.'],
  ['hand', 'Left hand welcome', 'The tools move to whichever side your palm isn’t.'],
];

export function Details() {
  return (
    <section className="details">
      <h2>Details we’re fussing over</h2>
      <ul>
        {ITEMS.map(([icon, title, text]) => (
          <li key={title}><Icon name={icon} /><h3>{title}</h3><p>{text}</p></li>
        ))}
      </ul>
    </section>
  );
}
