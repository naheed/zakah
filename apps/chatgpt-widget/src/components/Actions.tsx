// AGPL-3.0-or-later
import { useState, useRef } from 'react';
export type FollowUp = (text: string) => Promise<boolean>;
export type Action = readonly [label: string, prompt: string];

export const resultActions: Action[] = [
    ['Compare methods', 'Compare these same confirmed inputs. Ask which methods to include and flag any assumptions that cannot carry over.'],
    ['Edit inputs', 'I want to correct this estimate. Ask what changed. Keep my other amounts and answers as entered, without asking for them again.'],
];

export function Actions({ send, actions }: { send?: FollowUp; actions: Action[] }) {
    const busy = useRef(false);
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState('');
    async function submit(prompt: string) {
        if (busy.current) return;
        busy.current = true;
        setPending(true);
        const fallback = 'In chat, ask: “' + prompt + '”';
        try {
            setNotice(await send?.(prompt) ? 'Request sent. Continue in chat.' : fallback);
        } catch {
            setNotice(fallback);
        } finally {
            setPending(false);
            busy.current = false;
        }
    }
    return (
        <>
            {/* aria-disabled keeps keyboard focus on the pressed button. submit() ignores repeat presses. */}
            <div className="zf-actions">
                {actions.map(([label, prompt]) =>
                    <button key={label} type="button" className="zf-cta" aria-disabled={pending}
                        onClick={() => submit(prompt)}>{label}</button>)}
            </div>
            <p role="status" className="zf-muted">{pending ? 'Sending…' : notice}</p>
        </>
    );
}
