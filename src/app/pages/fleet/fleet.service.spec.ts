import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { FleetService } from './fleet.service';

describe('FleetService', () => {
  let service: FleetService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FleetService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('uses PATCH for company updates', () => {
    service.save('companies', { corporateName: 'Passage' }, 'company-id', null).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/companies/company-id`);
    expect(request.request.method).toBe('PATCH');
    request.flush({});
  });

  it('keeps seat reads and updates scoped to their bus', () => {
    service.list('seats', 'bus-id').subscribe();
    http.expectOne(`${environment.apiUrl}/buses/bus-id/seats`).flush([]);
    service.save('seats', { seatNumber: '01' }, 'seat-id', 'bus-id').subscribe();
    const request = http.expectOne(`${environment.apiUrl}/buses/bus-id/seats/seat-id`);
    expect(request.request.method).toBe('PUT');
    request.flush({});
  });

  it('does not add a client-selected company to manager creation payloads', () => {
    const payload = {
      code: 'BUS-01',
      model: 'Model',
      manufacturer: 'Manufacturer',
      licensePlate: 'ABC1D23',
    };
    service.save('buses', payload, null, null).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/buses`);
    expect(request.request.body).toEqual(payload);
    expect(request.request.method).toBe('POST');
    request.flush({});
  });

  it('rejects seat access without a parent bus', () => {
    expect(() => service.list('seats')).toThrow('A bus is required');
    http.expectNone(`${environment.apiUrl}/seats`);
  });
});
