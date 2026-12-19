// Shared Web MIDI input helper for connecting USB/Bluetooth MIDI keyboards in supported browsers.
export const connectMidiInput = async ({ onNoteOn, onNoteOff, onStatus } = {}) => {
  if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
    onStatus?.('Web MIDI is not supported in this browser (try Chrome or Edge).');
    return { connected: false, inputs: 0, disconnect: () => {} };
  }
  try {
    const access = await navigator.requestMIDIAccess();
    const bindAll = () => {
      const names = [];
      for (const input of access.inputs.values()) {
        names.push(input.name || 'MIDI device');
        input.onmidimessage = (event) => {
          const [status, note, velocity = 0] = event.data || [];
          const cmd = status & 0xf0;
          if (cmd === 0x90 && velocity > 0) onNoteOn?.(note, velocity / 127);
          else if (cmd === 0x80 || (cmd === 0x90 && velocity === 0)) onNoteOff?.(note);
        };
      }
      onStatus?.(names.length ? `MIDI connected: ${names.join(', ')}` : 'MIDI enabled (no hardware keyboard detected yet).');
      return names.length;
    };
    const count = bindAll();
    access.onstatechange = () => bindAll();
    const disconnect = () => {
      for (const input of access.inputs.values()) input.onmidimessage = null;
      access.onstatechange = null;
    };
    return { connected: true, inputs: count, disconnect };
  } catch (error) {
    onStatus?.(`MIDI access declined: ${error instanceof Error ? error.message : String(error)}`);
    return { connected: false, inputs: 0, disconnect: () => {} };
  }
};
