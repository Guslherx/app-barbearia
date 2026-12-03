import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { IonicModule } from '@ionic/angular/lazy';
import { SharedModule } from '../shared/shared.module';

import { MeusAgendamentosPageRoutingModule } from './meus-agendamentos-routing.module';

import { MeusAgendamentosPage } from './meus-agendamentos.page';

@NgModule({
  imports: [
    CommonModule,
    IonicModule,
    SharedModule,
    MeusAgendamentosPageRoutingModule
  ],
  declarations: [MeusAgendamentosPage]
})
export class MeusAgendamentosPageModule {}
