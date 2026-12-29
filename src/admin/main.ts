import { provideHttpClient } from '@angular/common/http';
import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { AdminComponent } from './admin.component';

bootstrapApplication(AdminComponent, {
  providers: [provideBrowserGlobalErrorListeners(), provideHttpClient()],
}).catch((error) => console.error(error));
