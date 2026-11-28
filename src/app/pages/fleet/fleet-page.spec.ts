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
    http.match(`${environment.apiUrl}/companies`).forEach((request) => request.flush([]));
    await fixture.whenStable();
    http.verify();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('opens the administrator bus form only after its controls exist', async () => {
    const { fixture, element } = await setup(true);
    expect(element.querySelector('#fleet-form')).toBeNull();
    const create = Array.from(element.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Novo Ônibus'),
    )!;
    create.click();
    await fixture.whenStable();
    expect(element.querySelector('[formcontrolname="companyUuid"]')).not.toBeNull();
    expect(element.querySelector('#fleet-form')).not.toBeNull();
  });

  it('does not offer company selection to a fleet manager', async () => {
    const { fixture, element } = await setup(false);
    Array.from(element.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Novo Ônibus'))!
      .click();
    await fixture.whenStable();
    expect(element.querySelector('#fleet-form')).not.toBeNull();
    expect(element.querySelector('[formcontrolname="companyUuid"]')).toBeNull();
  });

  it('does not offer company creation to a fleet manager', async () => {
    const { element } = await setup(false, 'companies');
    expect(
      Array.from(element.querySelectorAll('button')).some((button) =>
        button.textContent?.includes('Nova Empresa'),
      ),
    ).toBe(false);
  });
});
