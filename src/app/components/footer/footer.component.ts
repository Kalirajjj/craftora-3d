import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreSettingsService } from '../../services/store-settings.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.css']
})
export class FooterComponent implements OnInit {
  /** Contact details and business name come from Admin → Store settings. */
  readonly settings = inject(StoreSettingsService);
  currentYear = new Date().getFullYear();

  ngOnInit(): void {
    this.settings.load();
  }
}