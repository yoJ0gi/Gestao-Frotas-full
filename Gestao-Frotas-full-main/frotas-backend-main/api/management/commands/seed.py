from django.core.management.base import BaseCommand
from api.models import *

class Command(BaseCommand):
    def handle(self, *args, **kwargs):

        Disponibilidade.objects.get_or_create(nome="Disponivel")
        Disponibilidade.objects.get_or_create(nome="Atendendo")
        Disponibilidade.objects.get_or_create(nome="Inativa")

        Status.objects.get_or_create(nome="Aberto", codigo="ABERTO")
        Status.objects.get_or_create(nome="Em Atendimento", codigo="EM_ATENDIMENTO")
        Status.objects.get_or_create(nome="Finalizado", codigo="FINALIZADO")

        Prioridade.objects.get_or_create(nome="Baixa", codigo="BAIXA")
        Prioridade.objects.get_or_create(nome="Media", codigo="MEDIA")
        Prioridade.objects.get_or_create(nome="Alta", codigo="ALTA")
        Prioridade.objects.get_or_create(nome="Critica", codigo="CRITICA")

        crm, _ = TipoRegistro.objects.get_or_create(sigla="CRM")
        coren, _ = TipoRegistro.objects.get_or_create(sigla="COREN")

        Cargo.objects.get_or_create(nome="Medico", defaults={"tipo_registro": crm})
        Cargo.objects.get_or_create(nome="Enfermeiro", defaults={"tipo_registro": coren})
        Cargo.objects.get_or_create(nome="Tecnico de Enfermagem", defaults={"tipo_registro": coren})
        Cargo.objects.get_or_create(nome="Socorrista", defaults={"tipo_registro": None})
        Cargo.objects.get_or_create(nome="Motorista", defaults={"tipo_registro": None})

        self.stdout.write("seed dos tipos/categorias/utilitarios realizado com sucesso!")