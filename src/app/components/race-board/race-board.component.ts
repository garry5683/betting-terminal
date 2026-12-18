import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MarketType } from '../../models/market-type.model';
import { Meeting } from '../../models/meeting.model';
import { Race } from '../../models/race.model';

/**
 * Left-panel race board showing all races and their runners for the current meeting.
 *
 * Visual state rules (applied via CSS classes on each race card):
 *   • No market selected     → all cards in default state; no races are selectable.
 *   • PICK_4 selected, no batch chosen → all cards dimmed; user must select a starting
 *                              race from the top-bar buttons before interacting with the board.
 *   • PICK_4 selected, batch chosen    → only the four consecutive batch races are active;
 *                              every other race is dimmed.
 *   • WIN / TRIFECTA selected → races that do not support the market are dimmed;
 *                              highlighted races (selected or in a multi-race batch) stand out.
 *
 * Runner clicks are blocked on dimmed cards via pointer-events:none in the SCSS.
 */
@Component({
  selector: 'app-race-board',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './race-board.component.html',
  styleUrls: ['./race-board.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RaceBoardComponent {
  readonly meeting = input.required<Meeting>();
  readonly selectedMarket = input<MarketType | null>(null);
  readonly selectedRaceNo = input<number | null>(null);

  /** Race numbers that should be visually highlighted (the active legs of the current bet). */
  readonly highlightedRaceNos = input<number[]>([]);

  /** Emitted when the user clicks a race card header to change the active race. */
  readonly raceSelected = output<number>();

  /** Emitted when the user clicks a runner row; parent decides how to apply the selection. */
  readonly runnerSelected = output<{ raceNo: number; runnerNo: number }>();

  /** Returns true when the race is part of the active bet's target races or is selected. */
  isHighlighted(race: Race): boolean {
    return this.highlightedRaceNos().includes(race.raceNo) ||
      race.raceNo === this.selectedRaceNo();
  }

  /**
   * Returns true when the race card should be interactive (shows pointer cursor).
   * A race is enabled when a market is selected and the race supports that market,
   * except for PICK_4 before a starting race is chosen — nothing is enabled then.
   */
  isRaceEnabled(race: Race): boolean {
    const market = this.selectedMarket();
    return market === null || race.supportsMarket(market);
  }

  /**
   * Returns true when the race card should be dimmed and non-interactive.
   *
   * PICK_4 special case: once a market is selected but no race chosen,
   * all races are dimmed to signal that the user must pick a starting race
   * from the top-bar buttons first.  After selection, only races outside
   * the chosen four-race batch are dimmed.
   */
  isRaceDimmed(race: Race): boolean {
    const market = this.selectedMarket();
    if (market === null) return false;
    if (market === 'PICK_4') {
      return this.selectedRaceNo() === null || !this.isHighlighted(race);
    }
    return !race.supportsMarket(market) && !this.isHighlighted(race);
  }

  onRaceClick(race: Race): void {
    if (this.selectedMarket() !== null && race.supportsMarket(this.selectedMarket()!)) {
      this.raceSelected.emit(race.raceNo);
    }
  }

  onRunnerClick(event: Event, raceNo: number, runnerNo: number): void {
    event.stopPropagation();
    this.runnerSelected.emit({ raceNo, runnerNo });
  }
}
