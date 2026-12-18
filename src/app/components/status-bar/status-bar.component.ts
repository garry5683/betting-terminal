import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';

/** Payload passed to the status bar to display a timed notification. */
export interface StatusMessage {
  text: string;
  /** Controls the colour of the message strip: success = green, error = red, info = blue-grey. */
  type: 'success' | 'error' | 'info';
}

/**
 * Footer status strip that displays transient system messages.
 * Renders nothing when message is null; the parent (App) manages
 * the display timer and clears the message after a fixed interval.
 */
@Component({
  selector: 'app-status-bar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './status-bar.component.html',
  styleUrls: ['./status-bar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StatusBarComponent {
  /** The message to display, or null to hide the bar. */
  readonly message = input<StatusMessage | null>(null);
}
