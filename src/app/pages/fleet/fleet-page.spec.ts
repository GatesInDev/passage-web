import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { environment } from '../../../environments/environment';
import { FleetPage } from './fleet-page';

describe('FleetPage', () => {
  async function setup(admin: boolean, resource = 'buses') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { hasAnyRole: () => admin } },
        {
          provide: ActivatedRoute,
          useValue: { data: of({ resource }), paramMap: of(convertToParamMap({})) },
        },
      ],
    });
    const fixture = TestBed.createComponent(FleetPage);
    const http = TestBed.inject(HttpTestingController);
    http.match(`${environment.apiUrl}/${resource}`).forEach((request) => request.flush([]));
    http.expectNone(`${environment.apiUrl}/companies`);
    await fixture.whenStable();
    http.verify();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it.each([
    ['buses', 'Novo Ônibus'],
    ['drivers', 'Novo Motorista'],
  ])('opens the administrator %s form without company selection', async (resource, label) => {
    const { fixture, element } = await setup(true, resource);
    expect(element.querySelector('#fleet-form')).toBeNull();
    const create = Array.from(element.querySelectorAll('button')).find((button) =>
      button.textContent?.includes(label),
    )!;
    create.click();
    await fixture.whenStable();
    expect(element.querySelector('[formcontrolname="companyUuid"]')).toBeNull();
    expect(element.querySelector('#fleet-form')).not.toBeNull();
  });

  it.each([
    ['buses', 'Novo Ônibus'],
    ['drivers', 'Novo Motorista'],
  ])('does not offer company selection to a manager creating %s', async (resource, label) => {
    const { fixture, element } = await setup(false, resource);
    Array.from(element.querySelectorAll('button'))
      .find((button) => button.textContent?.includes(label))!
      .click();
    await fixture.whenStable();
    expect(element.querySelector('#fleet-form')).not.toBeNull();
    expect(element.querySelector('[formcontrolname="companyUuid"]')).toBeNull();
  });

  it('does not offer company navigation or creation to an administrator', async () => {
    const { element } = await setup(true);
    expect(element.textContent).not.toContain('Nova Empresa');
    expect(element.querySelector('a[href="/frotas/empresas"]')).toBeNull();
  });
});
