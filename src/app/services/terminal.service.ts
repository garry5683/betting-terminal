import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { roundCurrency } from '../models/market-type.model';

/**
 * Tracks the terminal's physical cash balance.
 * The balance increases whenever a bet stake is received — from both anonymous
 * cash bets and registered-client account bets.
 * The initial balance of $1,000 represents the opening float.
 */
@Injectable({ providedIn: 'root' })
export class TerminalService {
  private terminalBalanceSubject = new BehaviorSubject<number>(1000);

  /** Emits the current terminal balance whenever it changes. */
  terminalBalance$: Observable<number> = this.terminalBalanceSubject.asObservable();

  /** Synchronous snapshot of the current balance — use terminalBalance$ for reactive binding. */
  get balance(): number {
    return this.terminalBalanceSubject.getValue();
  }

  /**
   * Adds the given amount to the terminal balance and returns the new total.
   * Throws if the amount is not a positive finite number.
   */
  addCash(amount: number): number {
    const rounded = roundCurrency(amount);
    if (!Number.isFinite(rounded) || rounded <= 0) {
      throw new Error('Cash amount must be greater than 0');
    }
    const newBalance = roundCurrency(this.terminalBalanceSubject.getValue() + rounded);
    this.terminalBalanceSubject.next(newBalance);
    return newBalance;
  }
}
