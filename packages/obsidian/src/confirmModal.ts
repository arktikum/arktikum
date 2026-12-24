import { type App, Modal, Setting } from 'obsidian'

interface ConfirmOptions {
  title: string
  message: string
  confirmText: string
}

/** Resolves to false when the dialog is closed in any other way than with the confirm button. */
export function confirm(app: App, options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => new ConfirmModal(app, options, resolve).open())
}

class ConfirmModal extends Modal {
  private isConfirmed = false

  constructor(
    app: App,
    private readonly options: ConfirmOptions,
    private readonly onResult: (isConfirmed: boolean) => void
  ) {
    super(app)
  }

  onOpen(): void {
    const { title, message, confirmText } = this.options
    this.titleEl.setText(title)
    this.contentEl.createEl('p', { text: message })

    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText('Cancel').onClick(() => this.close()))
      .addButton((button) =>
        button
          .setButtonText(confirmText)
          .setDestructive()
          .onClick(() => {
            this.isConfirmed = true
            this.close()
          })
      )
  }

  onClose(): void {
    this.contentEl.empty()
    this.onResult(this.isConfirmed)
  }
}
