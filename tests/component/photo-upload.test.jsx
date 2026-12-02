import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@vercel/analytics/react', () => ({
  Analytics: () => null
}));

import App from '../../src/App.jsx';

describe('Component: Upload photo opens gallery picker (Issue #8)', () => {
  it('renders the hidden file input with accept="image/*" and without a capture attribute', async () => {
    const user = userEvent.setup();
    render(<App />);

    const fileInput = screen.getByLabelText('Upload gift photo');
    expect(fileInput).toHaveAttribute('type', 'file');
    expect(fileInput).toHaveAttribute('accept', 'image/*');
    expect(fileInput).not.toHaveAttribute('capture');

    const clickSpy = vi.spyOn(fileInput, 'click');
    await user.click(screen.getByRole('button', { name: 'Upload photo' }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back cleanly to manual Confirm Gift modal if a gallery image fails to decode', () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-bad-image');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let capturedImageInstance = null;
    const OriginalImage = globalThis.Image;
    globalThis.Image = class MockImage {
      constructor() {
        capturedImageInstance = this;
      }
      set src(_val) {
        // Trigger onerror manually below
      }
    };

    try {
      render(<App />);
      const fileInput = screen.getByLabelText('Upload gift photo');
      const badFile = new File(['not-an-image'], 'corrupt.jpg', { type: 'image/jpeg' });
      fireEvent.change(fileInput, { target: { files: [badFile] } });

      expect(createUrlSpy).toHaveBeenCalledWith(badFile);
      expect(capturedImageInstance).not.toBeNull();
      act(() => {
        capturedImageInstance.onerror();
      });

      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-bad-image');
      const dialog = screen.getByRole('dialog', { name: 'Confirm gift' });
      expect(within(dialog).getByRole('alert')).toHaveTextContent(
        "Couldn't read that photo — enter details manually below."
      );
    } finally {
      globalThis.Image = OriginalImage;
    }
  });
});
