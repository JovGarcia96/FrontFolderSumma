# Almacenamiento de archivos en Azure Blob Storage

Este documento describe cómo FinDrive guarda los documentos después de la integración del
frontend con la API: qué se persiste en SQL Server, qué vive en Azure, cómo se configura y qué
ocurre cuando Azure no está disponible.

## Decisión

Los binarios se guardan en **Azure Blob Storage**. La base de datos conserva solo metadatos y la
referencia al blob; nunca guarda el contenido ni entrega la cadena de conexión al navegador.

La tabla `archivos` ya contemplaba ambos mundos, así que no se crearon tablas nuevas:

| Columna | Uso |
|---|---|
| `ruta_archivo` | Nombre del blob (o nombre en disco cuando se usa el modo local de desarrollo). |
| `nombre_blob_azure` | Nombre del blob en el contenedor (GUID + extensión). |
| `contenedor_azure` | Contenedor efectivo, por defecto `findrive-documentos`. |
| `ruta_azure` | URL completa del blob, para auditoría y soporte. No se expone al cliente. |

El vínculo entre la tabla y el blob es el nombre del blob, no la URL: si el contenedor se mueve
de cuenta de almacenamiento, basta con actualizar la configuración y el nombre sigue siendo
válido.

## Flujo de subida

1. El navegador envía `multipart/form-data` a `POST /api/Archivos/upload` (campo `Archivo`,
   más `IdCarpeta` y `ModuloOrigen`). El token JWT viaja en `Authorization`.
2. La API valida el tamaño, la extensión permitida y la **firma de bytes** (magic numbers); los
   `.docx`/`.xlsx` se abren como ZIP para confirmar que son OOXML. El `Content-Type` declarado
   por el cliente no se usa como fuente de verdad.
3. Se calcula SHA-256 y se sube el contenido con `BlobClient.UploadAsync`, fijando
   `ContentType` en el blob.
4. Se guarda la fila en `archivos` con `nombre_blob_azure`, `contenedor_azure` y `ruta_azure`.
5. Si la persistencia falla, el blob recién subido se elimina para no dejar huérfanos.
6. La subida queda en `historial_archivos` (con el SHA-256) y en `actividad_log`.

## Flujo de descarga

`GET /api/Archivos/{id}/descargar` resuelve primero la ACL (propietario, carpeta compartida o
compartición directa vigente). Solo entonces abre el contenido:

- Blob de Azure, si `nombre_blob_azure` existe y el contenedor está configurado.
- Disco local, si el archivo es anterior a la migración y sigue en `wwwroot/uploads`.
- URL heredada de `ruta_azure`, para documentos antiguos guardados directamente en Azure por
  otros módulos.

La respuesta se entrega como `FileStreamResult` con `enableRangeProcessing`, de modo que el
navegador puede reanudar descargas grandes sin exponer el blob. La compartición vencida deja de
resolver la ACL y la descarga responde 403 aunque la URL de la API se conserve.

## Configuración

En `appsettings.json` (o variables de entorno en el App Service):

```json
{
  "Archivos": {
    "TamanoMaximoMB": 25,
    "ExtensionesPermitidas": [".pdf", ".docx", ".xlsx", ".png", ".jpg", ".jpeg"],
    "Azure": {
      "ConnectionString": "",
      "Contenedor": "findrive-documentos"
    }
  }
}
```

En Azure App Service se recomienda no escribir la cadena en el archivo, sino en la configuración
de la aplicación:

```
Archivos__Azure__ConnectionString = DefaultEndpointsProtocol=https;AccountName=...;AccountKey=...;EndpointSuffix=core.windows.net
Archivos__Azure__Contenedor      = findrive-documentos
```

También se acepta la variable estándar `AZURE_STORAGE_CONNECTION_STRING`. El contenedor se crea
automáticamente (`CreateIfNotExists`) si la cuenta tiene permiso; si no existe y la identidad no
puede crearlo, la API arranca en modo local y deja el motivo en el log.

Para producción se recomienda una identidad administrada en lugar de la clave de cuenta:

```
DefaultAzureCredential + BlobServiceClient(serviceUri)
```

La versión actual usa la cadena de conexión para no agregar dependencias de identidad; el punto
de extensión está en `FileStorageService`.

## Modo local (solo desarrollo)

Si no hay cadena de conexión, `FileStorageService` guarda en `wwwroot/uploads` con un nombre
GUID + extensión, exactamente como antes de la integración. Esto permite trabajar sin una cuenta
de Azure y mantiene compatibles los archivos existentes. En ese modo `nombre_blob_azure` queda
`NULL` y `ruta_archivo` es el nombre en disco.

El modo se elige solo por configuración: no hay código distinto por entorno en los controladores.

## Migración de archivos existentes

Los archivos que ya están en disco se pueden subir al contenedor sin cambiar la base, porque el
nombre del blob será el mismo `ruta_archivo`:

```bash
az storage blob upload-batch \
  --account-name <cuenta> \
  --destination findrive-documentos \
  --source ./wwwroot/uploads \
  --pattern "*"
```

Después, para cada fila migrada:

```sql
UPDATE archivos
SET nombre_blob_azure = ruta_archivo,
    contenedor_azure  = 'findrive-documentos'
WHERE nombre_blob_azure IS NULL
  AND ruta_archivo IS NOT NULL;
```

No es necesario rellenar `ruta_azure`; la API resuelve el blob por nombre y contenedor.

## Seguridad

- El contenedor debe ser **privado** (sin acceso anónimo). La API es la única puerta de entrada.
- No se devuelven URLs de blob en los DTO; el cliente descarga a través de la API para que la ACL
  se aplique también al binario.
- El nombre en disco/blob es un GUID: el nombre enviado por el usuario nunca toca el sistema de
  archivos ni permite path traversal.
- La eliminación de un archivo es lógica (se conserva el blob como evidencia documental); el
  acceso se corta porque la ACL ignora los registros con `eliminada = 1`.
- Las comparticiones vencidas se excluyen en la ACL y en el listado de recibidas.

## Costos y operación

- Los blobs se almacenan en la capa **Hot** por defecto; para documentos históricos se puede
  aplicar una política de ciclo de vida hacia Cool/Archive.
- Se recomienda activar soft delete y versioning del contenedor.
- El monitoreo debe vigilar el tamaño del contenedor y los errores 5xx de `UploadAsync`; el
  panel de control muestra el consumo por módulo y por tipo con `GET /api/Dashboard/almacenamiento`.
