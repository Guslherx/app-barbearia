import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { adminGuard, logadoGuard, visitanteGuard } from './core/guards';

const routes: Routes = [
  {
    path: 'home',
    loadChildren: () => import('./home/home.module').then( m => m.HomePageModule)
  },
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    canActivate: [visitanteGuard],
    loadChildren: () => import('./login/login.module').then( m => m.LoginPageModule)
  },
  {
    path: 'cadastro',
    canActivate: [visitanteGuard],
    loadChildren: () => import('./cadastro/cadastro.module').then( m => m.CadastroPageModule)
  },
  {
    path: 'servicos',
    canActivate: [logadoGuard],
    loadChildren: () => import('./servicos/servicos.module').then( m => m.ServicosPageModule)
  },
  {
    path: 'agendamento',
    canActivate: [logadoGuard],
    loadChildren: () => import('./agendamento/agendamento.module').then( m => m.AgendamentoPageModule)
  },
  {
    path: 'meus-agendamentos',
    canActivate: [logadoGuard],
    loadChildren: () => import('./meus-agendamentos/meus-agendamentos.module').then( m => m.MeusAgendamentosPageModule)
  },
  {
    path: 'gerenciar-horarios',
    canActivate: [adminGuard],
    loadChildren: () => import('./gerenciar-horarios/gerenciar-horarios.module').then( m => m.GerenciarHorariosPageModule)
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes)
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
