import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meeting } from '../models/meeting.model';
import { Race } from '../models/race.model';
import { Runner } from '../models/runner.model';
import { Ticket } from '../models/ticket.model';
import { WinBet } from '../models/bet.model';
import { LedgerService } from '../services/ledger.service';
import { TicketService } from '../services/ticket.service';
import { LedgerModalComponent } from './ledger-modal/ledger-modal.component';
import { RaceBoardComponent } from './race-board/race-board.component';
import { TicketDetailModalComponent } from './ticket-detail-modal/ticket-detail-modal.component';
import { TicketSearchModalComponent } from './ticket-search-modal/ticket-search-modal.component';

function createBoardMeeting(): Meeting {
  return new Meeting('Cup Day', 'Metro Track', '2026-12-16', [
    new Race(1, 'Race 1', ['WIN', 'TRIFECTA', 'PICK_4'], [
      new Runner(1, 'Lightning', 2.5),
      new Runner(2, 'Comet', 4.0),
    ]),
    new Race(4, 'Race 4', ['WIN'], [
      new Runner(1, 'Solo', 1.8),
    ]),
  ]);
}

/*
 * Component-level tests for the child and modal components.
 * Each test focuses on a single component in isolation using TestBed.
 * Where a service dependency is required (TicketService, LedgerService) the real service
 * is used so there is no risk of mock/production divergence.
 */
describe('Terminal Child & Modal Components', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        RaceBoardComponent,
        TicketDetailModalComponent,
        TicketSearchModalComponent,
        LedgerModalComponent,
      ],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('RaceBoardComponent dims unsupported races and emits raceSelected / runnerSelected', () => {
    const fixture = TestBed.createComponent(RaceBoardComponent);
    fixture.componentRef.setInput('meeting', createBoardMeeting());
    fixture.componentRef.setInput('selectedMarket', 'TRIFECTA');
    fixture.detectChanges();

    const raceSpy = vi.fn();
    const runnerSpy = vi.fn();
    fixture.componentInstance.raceSelected.subscribe(raceSpy);
    fixture.componentInstance.runnerSelected.subscribe(runnerSpy);

    const cards = fixture.nativeElement.querySelectorAll('.race-card') as NodeListOf<HTMLElement>;
    expect(cards[0].classList.contains('dimmed')).toBe(false);
    expect(cards[1].classList.contains('dimmed')).toBe(true);

    cards[1].click(); // disabled for TRIFECTA
    expect(raceSpy).not.toHaveBeenCalled();

    cards[0].click(); // enabled
    expect(raceSpy).toHaveBeenCalledWith(1);

    const firstRow = cards[0].querySelector('.runner-row') as HTMLElement;
    firstRow.click();
    expect(runnerSpy).toHaveBeenCalledWith({ raceNo: 1, runnerNo: 1 });
  });

  it('TicketDetailModalComponent renders formatted market, odds, and WIN estimated return', () => {
    const fixture = TestBed.createComponent(TicketDetailModalComponent);
    const winTicket = new Ticket(
      1001,
      'WIN',
      1,
      [{ raceNo: 1, runnerNo: 2, runnerName: 'Comet', odds: 4.0 }],
      12.5,
      new Date('2026-12-16T10:00:00Z')
    );
    fixture.componentRef.setInput('ticket', winTicket);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Ticket #1001');
    expect(text).toContain('#2 Comet');
    expect(text).toContain('@ 4.00');
    expect(text).toContain('$50.00');
  });

  it('TicketSearchModalComponent filters via TicketService and selects with ArrowDown + Enter', async () => {
    vi.useFakeTimers();
    try {
      const ticketService = TestBed.inject(TicketService);
      const meeting = createBoardMeeting();
      ticketService.placeBet(new WinBet(1, [1], 10), meeting).subscribe();
      ticketService.placeBet(new WinBet(1, [2], 20), meeting).subscribe();

      const fixture = TestBed.createComponent(TicketSearchModalComponent);
      const selectSpy = vi.fn();
      fixture.componentInstance.selectTicket.subscribe(selectSpy);
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(150);
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('.search-input') as HTMLInputElement;
      expect(fixture.nativeElement.querySelectorAll('.result-item').length).toBe(2);

      // Navigate to second result (#1001) and press Enter
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      fixture.detectChanges();
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      fixture.detectChanges();

      expect(selectSpy).toHaveBeenCalledWith(expect.objectContaining({ ticketNo: 1001 }));
    } finally {
      vi.useRealTimers();
    }
  });

  it('LedgerModalComponent switches between Terminal and Client ledgers reactively', () => {
    const ledgerService = TestBed.inject(LedgerService);
    ledgerService.recordTerminalTransaction('Win bet, Ticket 1001', 25, 1025);
    ledgerService.recordClientTransaction('C101', 'Trifecta bet, Ticket 1002', 40, 460);

    const fixture = TestBed.createComponent(LedgerModalComponent);
    fixture.componentRef.setInput('clientId', null);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#ledger-modal-title')?.textContent).toContain('Terminal Ledger');
    expect(fixture.nativeElement.textContent).toContain('Win bet, Ticket 1001');

    fixture.componentRef.setInput('clientId', 'C101');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#ledger-modal-title')?.textContent).toContain('Client Ledger — C101');
    expect(fixture.nativeElement.textContent).toContain('Trifecta bet, Ticket 1002');
  });
});
