import { ValidatorFn, Validators } from '@angular/forms';
import {
  PassageValidators,
  SelectOption,
  TableColumn,
  SEAT_POSITION_LABEL,
  SEAT_QUALITY_LABEL,
  optionsOf,
} from '../../shared';

export type FleetResource = 'companies' | 'buses' | 'drivers' | 'seats';
export type FleetValue = string | number | boolean | null;
export interface FleetRecord {
  id: string;
  isActive: boolean;
  [key: string]: FleetValue;
}
export interface FleetField {
  key: string;
  label: string;
  type?: 'number' | 'checkbox' | 'select';
  options?: SelectOption[];
  validators: ValidatorFn[];
}
export interface FleetDefinition {
  title: string;
  createLabel: string;
  fields: FleetField[];
  columns: TableColumn<FleetRecord>[];
}
const text = (key: string, label: string, max: number, min = 1): FleetField => ({
  key,
  label,
  validators: [Validators.required, Validators.minLength(min), Validators.maxLength(max)],
});
const columns = (...fields: string[][]): TableColumn<FleetRecord>[] =>
  fields.map(([key, header]) => ({ key, header }));

export const FLEET_DEFINITIONS: Record<FleetResource, FleetDefinition> = {
  companies: {
    title: 'Empresas',
    createLabel: 'Nova Empresa',
    fields: [
      text('corporateName', 'Razão social', 255, 3),
      {
        key: 'tradeName',
        label: 'Nome fantasia',
        validators: [Validators.minLength(3), Validators.maxLength(255)],
      },
      {
        key: 'documentId',
        label: 'CNPJ (sem pontuação)',
        validators: [
          Validators.required,
          PassageValidators.cnpj,
          Validators.minLength(14),
          Validators.maxLength(14),
        ],
      },
      {
        key: 'stateRegistration',
        label: 'Inscrição estadual',
        validators: [Validators.required, PassageValidators.stateRegistration],
      },
      text('stateRegulatoryAgency', 'Órgão regulador', 255, 3),
    ],
    columns: columns(
      ['documentId', 'CNPJ'],
      ['corporateName', 'Razão social'],
      ['tradeName', 'Nome fantasia'],
      ['stateRegistration', 'Inscrição estadual'],
      ['stateRegulatoryAgency', 'Órgão regulador'],
    ),
  },
  buses: {
    title: 'Ônibus',
    createLabel: 'Novo Ônibus',
    fields: [
      text('code', 'Código', 64),
      text('model', 'Modelo', 128),
      text('manufacturer', 'Fabricante', 128),
      text('licensePlate', 'Placa', 8),
    ],
    columns: columns(
      ['code', 'Código'],
      ['model', 'Modelo'],
      ['manufacturer', 'Fabricante'],
      ['licensePlate', 'Placa'],
      ['capacity', 'Capacidade'],
    ),
  },
  drivers: {
    title: 'Motoristas',
    createLabel: 'Novo Motorista',
    fields: [
      text('name', 'Nome', 100),
      text('licenseNumber', 'CNH', 20),
      { key: 'licenseCategory', label: 'Categoria da CNH', validators: [Validators.maxLength(5)] },
    ],
    columns: columns(['name', 'Nome'], ['licenseNumber', 'CNH'], ['licenseCategory', 'Categoria']),
  },
  seats: {
    title: 'Assentos',
    createLabel: 'Novo Assento',
    fields: [
      text('seatNumber', 'Número', 8),
      ...['row', 'column'].map((key, index): FleetField => ({
        key,
        label: index === 0 ? 'Fileira' : 'Coluna',
        type: 'number',
        validators: [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)],
      })),
      {
        key: 'position',
        label: 'Posição',
        type: 'select',
        options: optionsOf(SEAT_POSITION_LABEL),
        validators: [Validators.required],
      },
      {
        key: 'quality',
        label: 'Categoria',
        type: 'select',
        options: optionsOf(SEAT_QUALITY_LABEL),
        validators: [Validators.required],
      },
      { key: 'isAccessible', label: 'Acessível', type: 'checkbox', validators: [] },
    ],
    columns: [
      ...columns(['seatNumber', 'Número'], ['row', 'Fileira'], ['column', 'Coluna']),
      {
        key: 'position',
        header: 'Posição',
        value: (row) => SEAT_POSITION_LABEL[row['position'] as keyof typeof SEAT_POSITION_LABEL],
      },
      {
        key: 'quality',
        header: 'Categoria',
        value: (row) => SEAT_QUALITY_LABEL[row['quality'] as keyof typeof SEAT_QUALITY_LABEL],
      },
      {
        key: 'isAccessible',
        header: 'Acessível',
        value: (row) => (row['isAccessible'] ? 'Sim' : 'Não'),
      },
    ],
  },
};
