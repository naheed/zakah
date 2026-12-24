// AGPL-3.0-or-later
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { Actions, resultActions } from '../components/Actions';

afterEach(cleanup);
it('sends one follow-up and no report data during a double click', async () => {
    const send = vi.fn().mockResolvedValue(true);
    render(<Actions actions={resultActions} send={send}/>);
    const button = screen.getByRole('button',{name:'Compare methods'});
    fireEvent.click(button); fireEvent.click(button);
    await screen.findByText(/Request sent/);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).not.toMatch(/https|\$|data=/);
});
it.each([undefined, vi.fn().mockResolvedValue(false), vi.fn().mockRejectedValue(new Error('failed'))])(
    'offers the prompt when sending is unavailable',async send=>{
        render(<Actions actions={resultActions} send={send}/>);
        fireEvent.click(screen.getByText('Edit inputs'));
        await screen.findByText(/In chat, ask.*what changed/);
    });
