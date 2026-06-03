from django.contrib import admin
from .models import (
    Veiculo,
    Funcionario,
    CNH,
    ProfissionalSaude,
    Equipe,
    Ocorrencia,
    Paciente,
    Manutencao,
    Abastecimento,
    Cargo,
    Disponibilidade,
    Prioridade,
    Status,
    Atendente
)

admin.site.register(Veiculo)
admin.site.register(Funcionario)
admin.site.register(CNH)
admin.site.register(ProfissionalSaude)
admin.site.register(Equipe)
admin.site.register(Ocorrencia)
admin.site.register(Paciente)
admin.site.register(Manutencao)
admin.site.register(Abastecimento)
admin.site.register(Cargo)
admin.site.register(Disponibilidade)
admin.site.register(Prioridade)
admin.site.register(Status)
admin.site.register(Atendente)
