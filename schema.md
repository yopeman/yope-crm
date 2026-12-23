# Yope CRM

## Users

- name
- email
- pswd
- telegram username
- telegram connect code
- status: active, inactive
- timestamps (created at, updated at, deleted at) - ttis are apply for all collections 

## Projects

- name
- client information schema: Mixed - []
  - ```ts
    [
        {
            name: string,
            type: 'string' | 'text' | 'number' | 'bool' | 'enum',
            defaultValue: any,
            min: any,
            max: any,
            isRequired: boolean,
            options: [string]
        }
    ]
    ```
- funnel: []
  - label
  - description
  - order
  - is final
- created by

## Clients

- project
- name
- information: Mixed - based on the Projects.clientInformationSchema
- current stage
- last contact date
- next step
- next follow up date
- created by

## Follow up logs

- project
- client
- log date
- stage
- what's plan
- what happen
- what's next
- next follow up date
- logged by

## Invitations

- project
- email
- envited by: link, direct
- permission:
  - project: view, edit, delete
  - client: view, edit, delete
  - folloup log: view, edit, delete
- project owner

## Notifications

- user
- notificatio code
- title
- body
- is read
- target link - used to open the page from telegram
- is send by telegram
- reason if fail sending in telegram
