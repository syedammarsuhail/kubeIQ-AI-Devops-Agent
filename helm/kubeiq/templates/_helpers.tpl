{{- define "kubeiq.name" -}}kubeiq{{- end }}
{{- define "kubeiq.namespace" -}}{{ .Values.namespace | default "kubeiq" }}{{- end }}
{{- define "kubeiq.backend.fullname" -}}kubeiq-backend{{- end }}
{{- define "kubeiq.frontend.fullname" -}}kubeiq-frontend{{- end }}
{{- define "kubeiq.labels" -}}
app.kubernetes.io/name: {{ include "kubeiq.name" . }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end }}
