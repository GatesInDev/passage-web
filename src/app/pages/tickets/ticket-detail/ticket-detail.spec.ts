import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { UserRole } from '../../../core/models/user.model';
import { TicketDetail } from './ticket-detail';

describe('TicketDetail seat access', () => {
  async function setup(role: UserRole) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            user: signal({ role }),
            hasAnyRole: (...roles: UserRole[]) => roles.includes(role),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'ticket-id' }) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(TicketDetail);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/trips').flush([
      {
        id: 'trip-id',
        code: 'TRIP-001',
        busId: 'bus-id',
        status: 'SCHEDULED',
      },
    ]);
    http.expectOne('/api/v1/tickets/ticket-id').flush({
      id: 'ticket-id',
      code: 'TICKET-001',
      tripId: 'trip-id',
      seatId: 'seat-id',
      passengerName: 'Test Passenger',
      passengerDocument: '12345678909',
      price: 100,
      departureDateTime: '2026-12-02T12:00:00Z',
      isActive: true,
    });
    http.expectOne('/api/v1/fiscal-documents').flush([]);
    fixture.detectChanges();
    return { fixture, http };
  }

  it('loads and displays the seat number for a ticket seller', async () => {
    const { fixture, http } = await setup('TICKET_SELLER');
    http.expectOne('/api/v1/buses/bus-id/seats').flush([
      {
        id: 'seat-id',
        busId: 'bus-id',
        seatNumber: '07',
        position: 'WINDOW',
        isActive: true,
      },
    ]);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('07');
    expect(fixture.nativeElement.textContent).not.toContain('seat-id');
    http.verify();
  });

  it('keeps the identifier without requesting fleet access for an inspector', async () => {
    const { fixture, http } = await setup('INSPECTOR');
    http.expectNone('/api/v1/buses/bus-id/seats');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('seat-id');
    http.verify();
  });
});
