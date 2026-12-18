import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { App } from './app';

/*
 * Integration-level tests for the root App component.
 * These tests render the full component tree (including child components and modals)
 * and exercise real keyboard shortcuts, real service calls, and DOM assertions —
 * no mocks are used so the tests reflect actual user flows.
 *
 * Fake timers are required because MeetingService and ClientService use delay() to
 * simulate network round-trips; advancing the timers makes the Observables emit synchronously.
 */
describe('App', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function initApp() {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(150);
    fixture.detectChanges();
    return fixture;
  }

  it('should create the app and load meeting details in anonymous mode', async () => {
    const fixture = await initApp();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance).toBeTruthy();
    expect(compiled.querySelector('.meeting-name')?.textContent).toContain('Flemington Classic');
    expect(compiled.querySelectorAll('.race-card').length).toBe(5);
    expect(compiled.querySelector('.tb-amount')?.textContent).toContain('$1000.00');
    expect(compiled.querySelector('.empty-state')?.textContent).toContain('No tickets placed yet');
  });

  it('supports W, T, F4 (even inside input) and 1-5 shortcuts with disabled race checks', async () => {
    const fixture = await initApp();
    const app = fixture.componentInstance;

    // Select WIN via W
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'W' }));
    fixture.detectChanges();
    expect(app.selectedMarket()).toBe('WIN');

    // Select Race 4 via '4'
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
    fixture.detectChanges();
    expect(app.selectedRaceNo()).toBe(4);

    // Simulate focus inside an <input> and press F4 -> should switch to PICK_4
    const inputEl = fixture.nativeElement.querySelector('.runner-input') as HTMLInputElement;
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'F4', bubbles: true }));
    fixture.detectChanges();
    expect(app.selectedMarket()).toBe('PICK_4');
    expect(app.selectedRaceNo()).toBeNull();

    // Race 4 does not support PICK_4 -> pressing '4' should not select Race 4
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
    fixture.detectChanges();
    expect(app.selectedRaceNo()).toBeNull();

    // Race 1 supports PICK_4 -> pressing '1' selects Race 1 with 4 runner inputs
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    fixture.detectChanges();
    expect(app.selectedRaceNo()).toBe(1);
    expect(app.selectionLabels().length).toBe(4);
  });

  it('places an anonymous WIN bet, updates terminal balance, tickets panel, and ledger modal', async () => {
    const fixture = await initApp();
    const app = fixture.componentInstance;
    const el = fixture.nativeElement as HTMLElement;

    app.selectMarket('WIN');
    app.selectRace(1);
    app.onRunnerInputChange(0, '2');
    app.onStakeInputChange('25');
    app.placeBet();
    fixture.detectChanges();

    expect(app.terminalBalance()).toBe(1025);
    expect(el.querySelector('.tb-amount')?.textContent).toContain('$1025.00');
    expect(app.tickets().length).toBe(1);
    expect(app.tickets()[0].ticketNo).toBe(1001);
    expect(app.selectedMarket()).toBeNull();
    expect(app.selectedRaceNo()).toBeNull();

    // Open Ledger modal with F8
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F8' }));
    fixture.detectChanges();
    expect(el.querySelector('#ledger-modal-title')?.textContent).toContain('Terminal Ledger');
    expect(el.querySelector('.ledger-table tbody tr')?.textContent).toContain('Win bet, Ticket 1001');

    // Close modal with Escape
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('#ledger-modal-title')).toBeNull();
  });

  it('handles client login failure/success, client bet deduction, and F6 ticket search', async () => {
    const fixture = await initApp();
    const app = fixture.componentInstance;
    const el = fixture.nativeElement as HTMLElement;

    // Invalid login keeps fields and shows error
    app.clientIdInput.set('c101');
    app.pinInput.set('9999');
    app.doLogin();
    fixture.detectChanges();
    expect(app.loginError()).toContain('Invalid Client ID or PIN');
    expect(app.clientIdInput()).toBe('c101');

    // Valid login (case-insensitive)
    app.pinInput.set('1234');
    app.doLogin();
    await vi.advanceTimersByTimeAsync(200);
    fixture.detectChanges();
    expect(app.activeClient()?.clientId).toBe('C101');
    expect(el.querySelector('.client-name')?.textContent).toContain('Aarav Nair');

    // Place TRIFECTA bet
    app.selectMarket('TRIFECTA');
    app.selectRace(1);
    app.onRunnerInputChange(0, '1');
    app.onRunnerInputChange(1, '2');
    app.onRunnerInputChange(2, '3');
    app.onStakeInputChange('50');
    app.placeBet();
    fixture.detectChanges();

    expect(app.activeClient()?.balance).toBe(450);
    expect(app.terminalBalance()).toBe(1050);

    // Open Search modal with F6 and search by runner name
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6' }));
    await vi.advanceTimersByTimeAsync(150);
    fixture.detectChanges();
    expect(el.querySelector('#ticket-search-title')).not.toBeNull();
    expect(el.querySelectorAll('.result-item').length).toBe(1);

    // Select ticket from search results -> opens detail modal
    (el.querySelector('.result-item') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('#ticket-detail-title')?.textContent).toContain('Ticket #1001');
  });

  it('advances Trifecta runner slots sequentially when clicking runners on the left board', async () => {
    const fixture = await initApp();
    const app = fixture.componentInstance;

    app.selectMarket('TRIFECTA');
    app.selectRace(1);
    fixture.detectChanges();

    app.onBoardRunnerSelected({ raceNo: 1, runnerNo: 2 });
    app.onBoardRunnerSelected({ raceNo: 1, runnerNo: 4 });
    app.onBoardRunnerSelected({ raceNo: 1, runnerNo: 6 });
    fixture.detectChanges();

    expect(app.runnerInputs()).toEqual(['2', '4', '6']);
    expect(app.inputErrors()).toEqual(['', '', '']);
  });
});
